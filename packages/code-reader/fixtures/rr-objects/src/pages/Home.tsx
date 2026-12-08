import { Link, useNavigate } from "react-router";
import { Button } from "../components/Button";
import { SearchBox } from "../components/SearchBox";

function useProjects(): { id: string; name: string }[] {
  return [];
}

export function Home() {
  const navigate = useNavigate();
  const projects = useProjects();

  return (
    <main>
      <h2>Projects</h2>
      <SearchBox />
      <ul>
        {projects.map((p) => (
          <li key={p.id}>
            <Link to={`/projects/${p.id}`}>{p.name}</Link>
          </li>
        ))}
      </ul>
      <Button onClick={() => navigate("/settings/billing")}>Upgrade plan</Button>
    </main>
  );
}
