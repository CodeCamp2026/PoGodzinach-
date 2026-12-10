import { Layout } from '../../components/Layout';

// Zaślepka. Ekran skanera QR/NFC (W-009) robi inna osoba.
// Operator widzi tylko ten ekran, bez dostępu do panelu szkoły.
export function OperatorPage() {
  return (
    <Layout title="Ekran operatora wejścia">
      <p>Skanowanie QR i obsługa NFC (W-009).</p>
    </Layout>
  );
}
