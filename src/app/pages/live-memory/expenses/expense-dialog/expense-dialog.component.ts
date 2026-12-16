// pages/live-memory/expenses/expense-dialog/expense-dialog.component.ts
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { CURRENCIES } from '@models/planBooking.model';
import {
  EXPENSE_CATEGORIES, Expense, ExpenseCategory, ExpenseInput, ExpenseSplit, LedgerParticipant, todayIso,
} from '@models/livePlan.model';
import { apiMessage } from '../../../trip-workspace/plan-board.store';
import { parsePriceInput, formatPrice } from '../../../trip-workspace/link-preview/link-utils';
import { ExpenseStore } from '../expense.store';

export type ExpenseDialogData = { mode: 'create' } | { mode: 'edit'; expense: Expense };

const positiveAmount = (c: AbstractControl) => {
  const cents = parsePriceInput(c.value);
  return typeof cents === 'number' && cents > 0 ? null : { amount: true };
};

// Local date parts on purpose: toISOString() can shift the day.
const fromIso = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};
const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const toInput = (cents: number) => (cents / 100).toFixed(2);

@Component({
  selector: 'app-expense-dialog',
  imports: [
    NgTemplateOutlet, ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatSelectModule,
    MatButtonModule, MatButtonToggleModule, MatCheckboxModule, MatChipsModule, MatDatepickerModule, MatIconModule,
  ],
  providers: [provideNativeDateAdapter()],
  templateUrl: './expense-dialog.component.html',
  styleUrl: './expense-dialog.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseDialogComponent {
  readonly data = inject<ExpenseDialogData>(MAT_DIALOG_DATA);
  private dialogRef = inject<MatDialogRef<ExpenseDialogComponent, boolean>>(MatDialogRef);
  private fb = inject(NonNullableFormBuilder);
  readonly store = inject(ExpenseStore);

  readonly categories = EXPENSE_CATEGORIES;
  readonly expense: Expense | null = this.data.mode === 'edit' ? this.data.expense : null;
  readonly isEdit = this.expense !== null;
  readonly canDelete = this.expense ? this.store.canEdit(this.expense) : false;
  readonly me = this.store.viewerKey();

  /** Current crew + former members that are already part of this expense. */
  readonly people: LedgerParticipant[] = (() => {
    const e = this.expense;
    const inExpense = new Set(e ? [e.paid_by, ...e.shares.map(s => s.participant)] : []);
    return this.store.participants().filter(p => p.isCurrent || inExpense.has(p.key));
  })();

  readonly currencies = [...new Set([this.store.base(), ...CURRENCIES, ...(this.expense ? [this.expense.currency] : [])])];

  readonly form = this.fb.group({
    title: [this.expense?.title ?? '', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(200)]],
    amount: [this.expense ? toInput(this.expense.amount_cents) : '', positiveAmount],
    currency: [this.expense?.currency ?? this.store.base()],
    paidBy: [this.expense?.paid_by ?? this.me ?? '', Validators.required],
    category: this.fb.control<ExpenseCategory>(this.expense?.category ?? 'food'),
    spentOn: this.fb.control<Date | null>(fromIso(this.expense?.spent_on ?? todayIso())),
    notes: [this.expense?.notes ?? '', Validators.maxLength(2000)],
  });

  readonly splitMode = signal<'equal' | 'custom'>(this.expense?.split_mode ?? 'equal');
  readonly selected = signal<ReadonlySet<string>>(new Set(
    this.expense?.split_mode === 'equal'
      ? this.expense.shares.map(s => s.participant)
      : this.people.filter(p => p.isCurrent).map(p => p.key),
  ));
  /** null until the user edits a share; until then the equal split is prefilled. */
  private readonly custom = signal<Record<string, string> | null>(
    this.expense?.split_mode === 'custom'
      ? Object.fromEntries(this.expense.shares.map(s => [s.participant, toInput(s.cents)]))
      : null,
  );

  private readonly amountValue = toSignal(this.form.controls.amount.valueChanges, { initialValue: this.form.controls.amount.value });
  readonly currencyValue = toSignal(this.form.controls.currency.valueChanges, { initialValue: this.form.controls.currency.value });
  private readonly paidByValue = toSignal(this.form.controls.paidBy.valueChanges, { initialValue: this.form.controls.paidBy.value });
  readonly payer = computed(() => this.people.find(p => p.key === this.paidByValue()));
  readonly amountCents = computed(() => {
    const c = parsePriceInput(this.amountValue());
    return typeof c === 'number' && c > 0 ? c : null;
  });

  readonly perPerson = computed(() => {
    const amount = this.amountCents();
    const n = this.selected().size;
    if (!amount || !n) return null;
    return (amount % n ? '≈ ' : '') + formatPrice(Math.floor(amount / n), this.currencyValue());
  });

  readonly allSelected = computed(() => this.people.every(p => !p.isCurrent || this.selected().has(p.key)));

  readonly shares = computed<Record<string, string>>(() => {
    const custom = this.custom();
    if (custom) return custom;
    const amount = this.amountCents();
    const keys = this.people.map(p => p.key).filter(k => this.selected().has(k));
    return amount ? this.distribute(amount, keys) : {};
  });

  readonly customRemaining = computed(() =>
    (this.amountCents() ?? 0) - Object.values(this.shares()).reduce((sum, raw) => sum + this.cents(raw), 0));

  readonly status = computed(() => {
    const rest = this.customRemaining();
    const money = (c: number) => formatPrice(c, this.currencyValue());
    if (!this.amountCents()) return { ok: false, text: 'Enter an amount to split.' };
    if (this.people.some(p => this.isInvalid(p.key))) return { ok: false, text: 'Check the amounts marked in red.' };
    if (rest === 0) return { ok: true, text: 'Shares add up.' };
    return { ok: false, text: rest > 0 ? `${money(rest)} left to assign` : `${money(-rest)} too much` };
  });

  readonly showNotes = signal(!!this.expense?.notes);
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);
  readonly confirmDelete = signal(false);
  private disarmTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.disarmTimer));
    // A chip can be clicked off; keep one category selected.
    const category = this.form.controls.category;
    let last = category.value;
    category.valueChanges.pipe(takeUntilDestroyed()).subscribe(value => {
      if (value) last = value;
      else queueMicrotask(() => category.setValue(last));
    });
  }

  togglePerson(key: string): void {
    this.selected.update(prev => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  selectAll(all: boolean): void {
    this.selected.set(new Set(all ? this.people.filter(p => p.isCurrent).map(p => p.key) : []));
  }

  setCustom(key: string, value: string): void {
    this.custom.set({ ...this.shares(), [key]: value });
  }

  /** Spreads what is left over the empty fields, or over everyone if none is empty. */
  splitRest(): void {
    const current = this.people.filter(p => p.isCurrent).map(p => p.key);
    const empty = current.filter(k => !this.shares()[k]?.trim());
    const added = this.distribute(this.customRemaining(), empty.length ? empty : current, this.shares());
    this.custom.set({ ...this.shares(), ...added });
    this.formError.set(null);
  }

  private distribute(total: number, keys: string[], base: Record<string, string> = {}): Record<string, string> {
    return Object.fromEntries(keys.map((key, i) => {
      const part = Math.floor(total / keys.length) + (i < total % keys.length ? 1 : 0);
      return [key, toInput(this.cents(base[key]) + part)];
    }));
  }

  private cents(raw: string | undefined): number {
    const c = parsePriceInput(raw ?? '');
    return typeof c === 'number' ? c : 0;
  }

  isInvalid(key: string): boolean {
    return parsePriceInput(this.shares()[key] ?? '') === undefined;
  }

  nameOf(p: LedgerParticipant): string {
    return p.key === this.me ? 'Me' : p.name;
  }

  async save(): Promise<void> {
    this.formError.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.formError.set('Please check the highlighted fields.');
      return;
    }
    const v = this.form.getRawValue();
    const amount = this.cents(v.amount);

    let split: ExpenseSplit;
    if (this.splitMode() === 'equal') {
      const participants = [...this.selected()];
      if (participants.length === 0) {
        this.formError.set('Pick at least one person to split with.');
        return;
      }
      split = { mode: 'equal', participants };
    } else {
      const bad = this.people.find(p => this.isInvalid(p.key));
      if (bad) {
        this.formError.set(`Please check the amount for ${bad.name}.`);
        return;
      }
      const shares = this.people
        .map(p => ({ participant: p.key, amountCents: this.cents(this.shares()[p.key]) }))
        .filter(s => s.amountCents !== 0);
      const sum = shares.reduce((acc, s) => acc + s.amountCents, 0);
      if (sum !== amount) {
        this.formError.set(`The shares add up to ${formatPrice(sum, v.currency)} instead of ${formatPrice(amount, v.currency)}.`);
        return;
      }
      split = { mode: 'custom', shares };
    }

    const input: ExpenseInput = {
      title: v.title.trim(),
      category: v.category,
      amountCents: amount,
      currency: v.currency,
      paidBy: v.paidBy,
      spentOn: v.spentOn ? toIso(v.spentOn) : todayIso(),
      split,
      notes: v.notes.trim() || null,
    };

    this.saving.set(true);
    try {
      if (this.expense) await this.store.update(this.expense.expense_id, input);
      else await this.store.create(input);
      this.dialogRef.close(true);
    } catch (err) {
      console.error('Failed to save expense:', err);
      this.formError.set(apiMessage(err, 'Could not save the expense'));
    } finally {
      this.saving.set(false);
    }
  }

  /** First click arms (for 4 seconds), second click deletes. */
  async remove(): Promise<void> {
    if (!this.expense) return;
    clearTimeout(this.disarmTimer);
    if (!this.confirmDelete()) {
      this.confirmDelete.set(true);
      this.disarmTimer = setTimeout(() => this.confirmDelete.set(false), 4000);
      return;
    }
    if (await this.store.remove(this.expense.expense_id)) this.dialogRef.close(true);
    else this.confirmDelete.set(false);
  }
}