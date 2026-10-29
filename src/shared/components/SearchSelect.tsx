import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';

export type SearchOption = { value: string; label: string; detail?: string; keywords?: string };
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase();

export default function SearchSelect({
  label,
  value,
  options,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  options: SearchOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const id = useId(),
    root = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false),
    [search, setSearch] = useState(''),
    [active, setActive] = useState(0);
  const selected = options.find((option) => option.value === value);
  const tokens = normalize(search).trim().split(/\s+/).filter(Boolean);
  const matches = options.filter(
    (option) =>
      !option.value ||
      tokens.every((token) =>
        normalize(
          [option.label, option.detail, option.keywords].filter(Boolean).join(' '),
        ).includes(token),
      ),
  );
  const index = Math.min(active, Math.max(0, matches.length - 1));
  function close() {
    setOpen(false);
    setSearch('');
    setActive(0);
  }
  function choose(option: SearchOption) {
    onChange(option.value);
    close();
    input.current?.focus();
  }
  useEffect(() => {
    if (open)
      root.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [open, index, search]);
  useEffect(() => {
    close();
  }, [value, disabled]);
  return (
    <div
      className="section-select"
      ref={root}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) close();
      }}
    >
      <label htmlFor={id}>{label}</label>
      <div className="section-select-control">
        <Search size={16} aria-hidden="true" />
        <input
          ref={input}
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={id + '-options'}
          aria-autocomplete="list"
          aria-activedescendant={open && matches[index] ? id + '-option-' + index : undefined}
          disabled={disabled}
          value={open ? search : selected?.label || ''}
          placeholder={open ? 'Escribe para buscar…' : 'Seleccionar…'}
          onFocus={() => {
            setOpen(true);
            setSearch('');
            setActive(0);
          }}
          onClick={() => {
            if (!open) {
              setSearch('');
              setActive(0);
              setOpen(true);
            }
          }}
          onChange={(event) => {
            setSearch(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              if (!open) {
                setOpen(true);
                setActive(0);
              } else
                setActive(
                  (index + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) %
                    Math.max(1, matches.length),
                );
            } else if (event.key === 'Enter' && open) {
              event.preventDefault();
              if (matches[index]) choose(matches[index]);
            } else if (event.key === 'Escape') {
              event.preventDefault();
              close();
            } else if (event.key === 'Tab') close();
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          aria-label={'Abrir opciones de ' + label}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (open) close();
            else {
              setOpen(true);
              setSearch('');
              setActive(0);
            }
            input.current?.focus();
          }}
        >
          <ChevronDown size={16} />
        </button>
      </div>
      {open && (
        <div className="section-select-popup">
          <div className="section-select-count" role="status">
            {matches.filter((option) => option.value).length} opciones · Escribe para filtrar
          </div>
          <ul id={id + '-options'} role="listbox" aria-label={'Opciones de ' + label}>
            {matches.map((option, optionIndex) => (
              <li
                id={id + '-option-' + optionIndex}
                role="option"
                aria-selected={option.value === value}
                data-value={option.value}
                data-active={optionIndex === index}
                key={option.value}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
              >
                <span>{option.label}</span>
                {option.detail && <small>{option.detail}</small>}
              </li>
            ))}
          </ul>
          {matches.length === 1 && search && (
            <p className="section-select-empty">
              No hay coincidencias. Puedes quitar el filtro con la primera opción.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
