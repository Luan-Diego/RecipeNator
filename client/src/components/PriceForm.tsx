import { useEffect, useId, useState } from 'react';
import { fieldClass } from '../pages/Login';
import { pricesApi } from '../services/prices';
import type { PriceEntry } from '../utils/cost';

type Props = {
  /** Nome já preenchido (ex.: ao informar o preço de um ingrediente da receita). */
  initialName?: string;
  /** Lojas já cadastradas, sugeridas no campo "Loja". */
  stores: string[];
  /** Unidade sugerida (ex.: "un" quando a receita usa o ingrediente em unidades). */
  initialUnit?: PriceEntry['unit'];
  onSaved: (entry: PriceEntry) => void;
  onCancel?: () => void;
};

/** Formulário para cadastrar quanto você pagou por um ingrediente. */
export default function PriceForm({ initialName = '', stores, initialUnit = 'kg', onSaved, onCancel }: Props) {
  const uid = useId();
  const [name, setName] = useState(initialName);
  const [store, setStore] = useState(stores[0] ?? 'Geral');
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState<PriceEntry['unit']>(initialUnit);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => setName(initialName), [initialName]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const p = Number(price.replace(',', '.'));
    const q = Number(quantity.replace(',', '.'));
    if (!name.trim()) return setError('Informe o ingrediente.');
    if (!(p > 0)) return setError('Informe o preço pago.');
    if (!(q > 0)) return setError('Informe a quantidade da embalagem.');

    setBusy(true);
    try {
      const saved = await pricesApi.save({ name: name.trim(), store: store.trim() || 'Geral', price: p, quantity: q, unit });
      onSaved(saved);
      setPrice('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const label = 'mb-1 block text-[14px] font-semibold';

  return (
    <form onSubmit={submit} className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] items-end gap-3">
      <div>
        <label htmlFor={`${uid}-nome`} className={label}>
          Ingrediente
        </label>
        <input id={`${uid}-nome`} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Farinha de trigo" className={fieldClass} />
      </div>
      <div>
        <label htmlFor={`${uid}-loja`} className={label}>
          Loja
        </label>
        <input id={`${uid}-loja`} value={store} onChange={(e) => setStore(e.target.value)} maxLength={40} list={`${uid}-lojas`} className={fieldClass} />
        <datalist id={`${uid}-lojas`}>
          {stores.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      <div>
        <label htmlFor={`${uid}-preco`} className={label}>
          Preço pago (R$)
        </label>
        <input id={`${uid}-preco`} value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="5,90" className={fieldClass} />
      </div>
      <div>
        <label htmlFor={`${uid}-qtd`} className={label}>
          Quantidade da embalagem
        </label>
        <div className="flex gap-2">
          <input id={`${uid}-qtd`} value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="decimal" className={`${fieldClass} min-w-0 flex-1`} />
          <select
            aria-label="Unidade da embalagem"
            value={unit}
            onChange={(e) => setUnit(e.target.value as PriceEntry['unit'])}
            className={`${fieldClass} w-24`}
          >
            <option value="kg">kg</option>
            <option value="g">g</option>
            <option value="l">litro</option>
            <option value="ml">ml</option>
            <option value="un">unid.</option>
          </select>
        </div>
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="btn-primary disabled:opacity-40">
          Salvar preço
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn border-[1.5px] border-espresso">
            Cancelar
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="col-span-full text-sm text-chili">
          {error}
        </p>
      )}
    </form>
  );
}
