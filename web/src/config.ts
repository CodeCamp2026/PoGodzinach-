// Dopóki backend nie jest gotowy, panel działa na danych testowych (src/api/mock.ts).
// Prawdziwe API: uruchom z VITE_USE_MOCKS=false.
export const USE_MOCKS = import.meta.env.VITE_USE_MOCKS !== 'false';

// Zakres godzin widocznych w kalendarzu — szeroki, żeby było widać lekcje z planu.
// (Godzina startu udostępniania, robocze 14:00, to otwarte pytanie T-003.)
export const CALENDAR_START = '06:00';
export const CALENDAR_END = '22:00';
