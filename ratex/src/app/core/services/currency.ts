import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

export interface RateData {
  rates: Record<string, number>; // value of 1 USD in each currency
  updated: Date;
}

interface ApiResponse {
  result: string;
  time_last_update_unix: number;
  rates: Record<string, number>;
}

@Injectable({ providedIn: 'root' })
export class Currency {
  private http = inject(HttpClient);

  getRates(): Observable<RateData> {
    return this.http.get<ApiResponse>('https://open.er-api.com/v6/latest/USD').pipe(
      map((res) => {
        if (res.result !== 'success') throw new Error('Rate service failed');
        return { rates: res.rates, updated: new Date(res.time_last_update_unix * 1000) };
      }),
    );
  }
}
