-- Cztery konta demo (hasło demo1234) dla lokalnej/dev/testowej bazy. NIGDY w produkcji.
-- Wymaga wcześniej lublin-demo.sql (członkostwa w szkole SP10). Compose ładuje ten plik tylko przy SEED_DEMO_ACCOUNTS=true.
BEGIN;
-- Demo accounts mirror existing panel accounts. Password stored as PBKDF2 hash only.
CREATE TEMP TABLE seed_demo_users (email text, password_hash text, first_name text, last_name text, system_role text) ON COMMIT DROP;
INSERT INTO seed_demo_users VALUES
  ('mosir@demo.pl', '10000:07f96c376cf50c36129a86e42cf5eca2:81185e66d1f08638a47379b9c9c3b15932e24f5c469aebda8b3c894698e4bab5', 'Marta', 'Admin', 'MOSIR_ADMIN'),
  ('dyrektor@demo.pl', '10000:30076db77ad046335f67f49a1290521b:c61a5da63145351f59b38fa87487bf633be571dd5d8f840fa10d7bdf5e49cc20', 'Jan', 'Kowalski', 'SCHOOL_DIRECTOR'),
  ('operator@demo.pl', '10000:618afcba29471ece32ed9b483f257fcd:a7f993294a5bde77e2de9317fcb6c468efa6159cac2846e32bc9440e5687b643', 'Piotr', 'Wiśniewski', 'SCHOOL_OPERATOR'),
  ('anna@demo.pl', '10000:f125dc87756c2a1460c98bd698b32938:9029bf40b2e1dbb65549c09b80c31c8234e33a33eb1ece78badfbfa8b0605acf', 'Anna', 'Nowak', 'USER');
INSERT INTO users (email, password_hash, first_name, last_name, system_role) SELECT email, password_hash, first_name, last_name, system_role FROM seed_demo_users ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, first_name = EXCLUDED.first_name, last_name = EXCLUDED.last_name, system_role = EXCLUDED.system_role, updated_at = NOW();
INSERT INTO school_memberships (school_id, user_id, role) SELECT s.id, u.id, member.role FROM (VALUES ('dyrektor@demo.pl', 'DIRECTOR'), ('operator@demo.pl', 'OPERATOR')) AS member(email, role) JOIN users u ON u.email = member.email JOIN schools s ON s.source_key = 'SP10' ON CONFLICT (school_id, user_id) DO UPDATE SET role = EXCLUDED.role;
COMMIT;
