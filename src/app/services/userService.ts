import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';
import { CreateUserResponse, Friend, MemoriseUser } from '../models/userInterface.model';
import { UpdateStandardResponse } from '../models/api-responses.model';
import { environment } from '../../environments/environment';
import { UserStorageData } from '../models/billing.model';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private http = inject(HttpClient);

  private loggedInUserId: string | null = null;
  private storageKey = 'loggedInUserId';
  private userIdSource = new BehaviorSubject<string | null>(null);
  userId$ = this.userIdSource.asObservable();

  private _profileThumbnail = signal<string>('assets/img/1.png');
  public profileThumbnail = this._profileThumbnail.asReadonly();

  constructor() {
    const storedUserId = localStorage.getItem(this.storageKey);
    if (storedUserId) {
      this.loggedInUserId = JSON.parse(storedUserId);
      this.userIdSource.next(this.loggedInUserId);
    }
  }

  setLoggedInUserId(userId: string): void {
    this.loggedInUserId = userId;
    this.userIdSource.next(userId);
    localStorage.setItem(this.storageKey, JSON.stringify(userId));
    console.log("loggedinUser set to:", this.loggedInUserId);
  }

  getLoggedInUserId(): string | null {
    const storedValue = localStorage.getItem(this.storageKey);
    return storedValue ? JSON.parse(storedValue) : null;
  }

  private apiUrl = `${environment.apiUrl}/users`;

  getUser(id: string) {
    return this.http.get<MemoriseUser>(`${this.apiUrl}/${id}`);
  }

  updateUser(userId: string, userData: MemoriseUser): Observable<MemoriseUser> {
    const url = `${this.apiUrl}/${userId}`;
    return this.http.put<MemoriseUser>(url, userData);
  }

  updateUserProfilePic(userId: string, profilePicUrl: string, profilePicThumbUrl: string): Observable<UpdateStandardResponse> {
    const url = `${this.apiUrl}/profilepic/${userId}`;
    const body = { profilepic: profilePicUrl, profilepic_thumb: profilePicThumbUrl };
    return this.http.put<UpdateStandardResponse>(url, body);
  }

  searchUsers(searchTerm: string, userId: string): Observable<Friend[]> {
    return this.http.get<Friend[]>(`${this.apiUrl}/search/users/${userId}?term=${searchTerm}`);
  }

  getUserAccountType(userId: string): Observable<UserStorageData> {
    return this.http.get<UserStorageData>(`${this.apiUrl}/userStorageData/${userId}`);
  }

  createUser(email: string): Observable<CreateUserResponse> {
    return this.http.post<CreateUserResponse>(`${this.apiUrl}`, { email });
  }

  clearLoggedInUserId(): void {
    this.loggedInUserId = null;
    localStorage.removeItem(this.storageKey);
    this.userIdSource.next(null);
  }
}