import { useParams } from "react-router";
import { Card } from "../components/Card";

export function ProjectDetail() {
  const { projectId } = useParams();

  return (
    <main>
      <h2>Project {projectId}</h2>
      <button>Archive project</button>
      <Card title="Members">
        <button>Invite member</button>
      </Card>
    </main>
  );
}
