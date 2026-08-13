/**
 * Dá (ou tira) o papel de administrador de uma conta que já existe:
 *   npm run make-admin -- seu@email.com
 *   npm run make-admin -- seu@email.com --remove
 */
import mongoose from 'mongoose';
import { connectDb } from '../config/db.js';
import { User } from '../models/User.js';

async function main() {
  const email = process.argv.slice(2).find((a) => !a.startsWith('--'))?.toLowerCase().trim();
  const remove = process.argv.includes('--remove');
  if (!email) {
    console.error('Uso: npm run make-admin -- seu@email.com [--remove]');
    process.exit(1);
  }
  await connectDb();
  const user = await User.findOneAndUpdate({ email }, { role: remove ? 'user' : 'admin' });
  if (!user) console.error(`Nenhuma conta com o e-mail ${email}. Crie a conta no site primeiro.`);
  else console.log(`${user.name} (${email}) agora é ${remove ? 'usuário comum' : 'administrador'}.`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
