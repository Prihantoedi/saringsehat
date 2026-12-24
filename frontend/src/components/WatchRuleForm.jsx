import { useState } from "react";

export function WatchRuleForm({ onSubmit }) {
  const [name, setName] = useState("");
  const [maxSugars, setMaxSugars] = useState("");
  const [minProtein, setMinProtein] = useState("");
  const [maxFat, setMaxFat] = useState("");
  const [nutriscore, setNutriscore] = useState("");

  const hasCriteria =
    maxSugars !== "" || minProtein !== "" || maxFat !== "" || nutriscore !== "";

  const handleSubmit = (e) => {
    e.preventDefault();
    const criteria = {};
    if (maxSugars !== "") criteria.max_sugars = Number(maxSugars);
    if (minProtein !== "") criteria.min_protein = Number(minProtein);
    if (maxFat !== "") criteria.max_fat = Number(maxFat);
    if (nutriscore) criteria.nutriscore = nutriscore;

    onSubmit({ name, criteria });

    setName("");
    setMaxSugars("");
    setMinProtein("");
    setMaxFat("");
    setNutriscore("");
  };

  return (
    <form onSubmit={handleSubmit} className="watch-rule-form">
      <input
        type="text"
        placeholder="Rule name (e.g. Low Sugar Snacks)"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="rule-name-input"
        required
      />
      <div className="criteria-builder">
        <h4>Criteria</h4>
        <label>
          Max sugars (g/100g):
          <input
            type="number"
            min="0"
            value={maxSugars}
            onChange={(e) => setMaxSugars(e.target.value)}
            name="max_sugars"
          />
        </label>
        <label>
          Min protein (g/100g):
          <input
            type="number"
            min="0"
            value={minProtein}
            onChange={(e) => setMinProtein(e.target.value)}
            name="min_protein"
          />
        </label>
        <label>
          Max fat (g/100g):
          <input
            type="number"
            min="0"
            value={maxFat}
            onChange={(e) => setMaxFat(e.target.value)}
            name="max_fat"
          />
        </label>
        <label>
          Nutri-Score:
          <select
            name="nutriscore"
            value={nutriscore}
            onChange={(e) => setNutriscore(e.target.value)}
          >
            <option value="">Any</option>
            <option value="a">A</option>
            <option value="b">B</option>
            <option value="c">C</option>
            <option value="d">D</option>
            <option value="e">E</option>
          </select>
        </label>
      </div>
      <button type="submit" className="create-rule-button" disabled={!name.trim() || !hasCriteria}>
        Create Rule
      </button>
    </form>
  );
}
