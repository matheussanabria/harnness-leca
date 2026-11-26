// One field of an action form. Element lists are read from the code on every render, so they follow hand edits.
import { elementChoices, type FieldSpec, questionOf } from "../../../features/diagram/actions/index.ts";

export function ActionField({
  id,
  field,
  values,
  source,
  onChange,
}: {
  id: string;
  field: FieldSpec;
  values: Readonly<Record<string, string>>;
  source: string;
  onChange: (name: string, value: string) => void;
}) {
  const value = values[field.name] ?? "";
  const common = {
    id,
    className: "action-field__control",
    value,
    "data-field": field.name,
    "aria-describedby": field.hint ? `${id}-hint` : undefined,
  };
  const options =
    field.kind === "element" && field.source ? elementChoices(field.source, source) : (field.choices ?? []);
  return (
    <div className="action-field">
      <label htmlFor={id}>
        {questionOf(field, values)} {field.optional && <small>(opcional)</small>}
      </label>
      {field.kind === "textarea" ? (
        <textarea {...common} placeholder={field.placeholder} onChange={(e) => onChange(field.name, e.target.value)} />
      ) : field.kind === "choice" || field.kind === "element" ? (
        <select {...common} onChange={(e) => onChange(field.name, e.target.value)}>
          {field.kind === "element" && field.optional && <option value="">(nenhum)</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...common}
          type={field.kind === "number" ? "number" : "text"}
          min={field.kind === "number" ? 1 : undefined}
          max={field.kind === "number" ? 20 : undefined}
          placeholder={field.placeholder}
          onChange={(e) => onChange(field.name, e.target.value)}
        />
      )}
      {field.hint && (
        <small className="action-field__hint" id={`${id}-hint`}>
          {field.hint}
        </small>
      )}
    </div>
  );
}
