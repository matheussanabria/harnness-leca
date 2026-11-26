// Generated from ui/web/src/features/diagram/actions/index.ts by build-prototype.js. Do not edit.
window.__m = window.__m || {};
__m.index = (() => {
// Public face of the action panel logic (EP-21.14): which actions a diagram type offers, the elements that fill the
// forms (read from the code, so they are always current) and the initial values of a form.
                                               
const { ER_ACTIONS, SEQUENCE_ACTIONS } = __m.catalog;
const { erEntities } = __m.er;
const { sequenceParticipants } = __m.sequence;
                                                                

                                                                              

const BY_TYPE                                                      = { sequence: SEQUENCE_ACTIONS, er: ER_ACTIONS };

/** Types that have an action panel: the others stay text only (flowcharts have the Flow editor, gantt is text). */
const actionsFor = (type             )                        => BY_TYPE[type] ?? [];

/** The list a field of kind `element` shows, in the order of the code. */
function elementChoices(source                                  , text        )           {
  if (source === "participants") {
    return sequenceParticipants(text).map((p) => ({
      value: p.id,
      label: p.label === p.id ? p.id : `${p.label} (${p.id})`,
    }));
  }
  return erEntities(text).map((name) => ({ value: name, label: name }));
}

/** Initial values of a form: the declared default, and for an element list the first element (the second for a target). */
function initialValues(spec            , text        )                         {
  const values                         = {};
  const taken = new Set        ();
  for (const field of spec.fields) {
    if (field.kind === "element" && field.source) {
      const options = elementChoices(field.source, text);
      const pick = field.optional ? undefined : (options.find((o) => !taken.has(o.value)) ?? options[0]);
      values[field.name] = pick ? pick.value : "";
      if (pick) taken.add(pick.value);
    } else values[field.name] = field.initial ?? "";
  }
  return values;
}

/** The question of a field with the chosen elements filled in. */
function questionOf(field           , values                                  )         {
  return (field.question ?? field.label)
    .replace("{from}", values.from || "primeira")
    .replace("{to}", values.to || "segunda");
}

return { actionsFor, elementChoices, initialValues, questionOf };
})();
window.Actions = __m.index;
