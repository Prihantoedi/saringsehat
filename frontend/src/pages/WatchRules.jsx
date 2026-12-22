import { WatchRuleForm } from "../components/WatchRuleForm";
import { useWatchRules } from "../hooks/useWatchRules";

export function WatchRulesPage() {
  const { rules, loading, createRule } = useWatchRules();

  return (
    <div className="page">
      <h1>Watch Rules</h1>
      <WatchRuleForm onSubmit={createRule} />
      {loading && <div className="loading">Loading...</div>}
      <h2>Your Rules</h2>
      <ul>
        {rules.map((rule) => (
          <li key={rule.id}>
            <strong>{rule.name}</strong> - {JSON.stringify(rule.criteria)}
          </li>
        ))}
      </ul>
    </div>
  );
}