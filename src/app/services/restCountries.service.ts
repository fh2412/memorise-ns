import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { EMPTY, Observable } from 'rxjs';
import { expand, map, reduce, shareReplay, switchMap } from 'rxjs/operators';
import { environment } from '../../environments/environment';

export interface Country {
  name: string;
  flag: string;
  region: string;
  cca2: string;
}

interface Geocords {
  lat: number;
  long: number;
}

interface RawCountry {
  names: { common: string };
  flag: { emoji: string };
  region: string;
  codes: { alpha_2: string };
}

interface RawCountryGeocords {
  coordinates: { lat: number; lng: number };
}

interface Page<T> {
  data: {
    objects: T[];
    meta: { total: number; count: number; limit: number; offset: number; more: boolean };
  };
}

interface UserCountryResponse {
  country: string;
}

const COUNTRIES_API = 'https://api.restcountries.com/countries/v5';
const PAGE_SIZE = 100; // max on the free plan

@Injectable({ providedIn: 'root' })
export class CountryService {
  private http = inject(HttpClient);

  private readonly headers = new HttpHeaders({
    Authorization: `Bearer ${environment.restCountriesApiKey}`,
  });

  // The list rarely changes, so fetch it once per session.
  private countries$?: Observable<Country[]>;

  getCountries(): Observable<Country[]> {
    this.countries$ ??= this.fetchPage(0).pipe(
      expand(res =>
        res.data.meta.more
          ? this.fetchPage(res.data.meta.offset + res.data.meta.count)
          : EMPTY
      ),
      reduce((all, res) => all.concat(res.data.objects), [] as RawCountry[]),
      map(countries =>
        countries.map(c => ({
          name: c.names.common,
          flag: c.flag.emoji,
          region: c.region,
          cca2: c.codes.alpha_2,
        }))
      ),
      shareReplay(1)
    );
    return this.countries$;
  }

  private fetchPage(offset: number): Observable<Page<RawCountry>> {
    const params = new HttpParams()
      .set('response_fields', 'names.common,flag.emoji,region,codes.alpha_2')
      .set('limit', PAGE_SIZE)
      .set('offset', offset);
    return this.http.get<Page<RawCountry>>(COUNTRIES_API, { headers: this.headers, params });
  }

  getCountriesGeocords(countryname: string): Observable<Geocords[]> {
    // names.common/{value} is an exact (case-insensitive) match, so "Niger" no longer matches "Nigeria".
    const params = new HttpParams().set('response_fields', 'coordinates.lat,coordinates.lng');
    return this.http
      .get<Page<RawCountryGeocords>>(
        `${COUNTRIES_API}/names.common/${encodeURIComponent(countryname)}`,
        { headers: this.headers, params }
      )
      .pipe(
        map(res =>
          res.data.objects.map(c => ({
            lat: c.coordinates.lat,
            long: c.coordinates.lng,
          }))
        )
      );
  }

  getCountryGeocordsByUserId(userId: string): Observable<Geocords[]> {
    return this.http
      .get<UserCountryResponse>(`${environment.apiUrl}/users/country/${userId}`)
      .pipe(
        switchMap(r => this.getCountriesGeocords(r.country ?? 'Austria'))
      );
  }
}