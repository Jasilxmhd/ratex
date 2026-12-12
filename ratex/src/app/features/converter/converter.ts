
import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import countryToCurrency from 'country-to-currency';
import { Currency, RateData } from '../../core/services/currency';

const REFRESH_SECONDS = 60;

@Component({
  selector: 'app-converter',
  imports: [FormsModule, DatePipe],
  templateUrl: './converter.html',
  styleUrl: './converter.css',
})
export class Converter {
  private api = inject(Currency);
  private destroyRef = inject(DestroyRef);

  private codes = countryToCurrency as Record<string, string>;

  private regionNames = new Intl.DisplayNames(['en'], {
    type: 'region',
  });

  private currencyNames = new Intl.DisplayNames(['en'], {
    type: 'currency',
  });

  // Themes
  themes = [
    { id: 'blue', label: 'Dark blue' },
    { id: 'noir', label: 'Noir' },
    { id: 'wine', label: 'Wine' },
    { id: 'forest', label: 'Forest' },
  ];

  theme = signal(this.savedTheme());

  // Greeting
  showGreeting = signal(true);
  greeting = signal(this.getGreeting());

  // Date and time
  now = signal(new Date());

  // Currency data
  data = signal<RateData | null>(null);
  error = signal('');
  countdown = signal(REFRESH_SECONDS);

  // Converter values
  amount = signal<number | null>(1);
  from = signal('SA');
  to = signal('IN');

  // Available countries
  countries = computed(() => {
    const rates = this.data()?.rates;

    if (!rates) return [];

    return Object.entries(this.codes)
      .filter(([, code]) => rates[code])
      .map(([country, code]) => ({
        country,
        code,
        name: this.regionNames.of(country) ?? country,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  // Currency codes
  fromCode = computed(() => this.codes[this.from()]);
  toCode = computed(() => this.codes[this.to()]);

  // Exchange rate
  rate = computed(() => {
    const rates = this.data()?.rates;

    return rates
      ? rates[this.toCode()] / rates[this.fromCode()]
      : 0;
  });

  // Converted amount
  result = computed(() =>
    this.format((this.amount() ?? 0) * this.rate()),
  );

  // Google comparison link
  googleLink = computed(
    () =>
      `https://www.google.com/search?q=1+${this.fromCode()}+to+${this.toCode()}`,
  );

  // Saved theme
  private savedTheme() {
    try {
      return localStorage.getItem('ratex-theme') ?? 'blue';
    } catch {
      return 'blue';
    }
  }

  // Greeting based on current time
  private getGreeting(): string {
  const hour = new Date().getHours();

  if (hour < 12) return 'Good morning';      // 12:00 AM to 11:59 AM
  if (hour < 17) return 'Good afternoon';    // 12:00 PM to 4:59 PM
  if (hour < 21) return 'Good evening';      // 5:00 PM to 8:59 PM

  return 'Good night';                       // 9:00 PM to 11:59 PM
}

  constructor() {
    // Apply and save theme
    effect(() => {
      document.documentElement.dataset['theme'] = this.theme();

      try {
        localStorage.setItem('ratex-theme', this.theme());
      } catch {
        // Theme still works without localStorage
      }
    });

    // Initial currency fetch
    this.refresh();

    // Update clock and currency countdown
    const timer = setInterval(() => {
      this.now.set(new Date());

      this.countdown.update((seconds) => seconds - 1);

      if (this.countdown() <= 0) {
        this.refresh();
      }
    }, 1000);

    // Update greeting text every second
    const greetingClock = setInterval(() => {
      this.greeting.set(this.getGreeting());
    }, 1000);

    // Hide greeting after 1 minute
    const greetingHide = setTimeout(() => {
      this.showGreeting.set(false);
    }, 60_000);

    // Clear timers when component is destroyed
    this.destroyRef.onDestroy(() => {
      clearInterval(timer);
      clearInterval(greetingClock);
      clearTimeout(greetingHide);
    });
  }

  // Fetch exchange rates
  refresh() {
    this.countdown.set(REFRESH_SECONDS);

    this.api.getRates().subscribe({
      next: (data) => {
        this.data.set(data);
        this.error.set('');
      },
      error: () => {
        this.error.set(
          'Could not get rates. Check your internet. Trying again in 30 seconds.',
        );
        this.countdown.set(30);
      },
    });
  }

  // Swap currencies
  swap() {
    const oldFrom = this.from();

    this.from.set(this.to());
    this.to.set(oldFrom);
  }

  // Currency name
  currencyName(code: string) {
    return this.currencyNames.of(code) ?? code;
  }

  // Format amount
  format(value: number) {
    const options =
      Math.abs(value) < 1
        ? { maximumSignificantDigits: 4 }
        : { maximumFractionDigits: 2 };

    return new Intl.NumberFormat('en-IN', options).format(value);
  }
}
