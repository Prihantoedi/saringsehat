import { useState } from "react";

export function WatchRuleForm({ onSubmit }) {
  const [name, setName] = useState("");
  const [criteria, setCriteria] = useState({});

  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit({ name, criteria }); }} className="watch-rule-form">
      <input
        type="text"
        placeholder="Rule name (e.g. Low Sugar Snacks)"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="rule-name-input"
      />
      <div className="criteria-builder">
        <h4>Criteria</h4>
        <label>
          Max sugars (g/100g):
          <input type="number" name="max_sugars" />
        </label>
        <label>
          Min protein (g/100g):
          <input type="number" name="min_protein" />
        </label>
        <label>
          Max fat (g/100g):
          <input type="number" name="max_fat" />
        </label>
        <label>
          Nutri-Score:
          <select name="nutriscore">
            <option value="a">A</option>
            <option value="b">B</option>
            <option value="c">C</option>
            <option value="d">D</option>
            <option value="e">E</option>
          </select>
        </label>
      </div>
      <button type="submit" className="create-rule-button">Create Rule</button>
    </form>
  );
}