import { useNavigate } from "@tanstack/react-router";

export function PostPage() {
  const navigate = useNavigate();

  return (
    <article>
      <button onClick={() => navigate({ to: "/posts" })}>Back to posts</button>
      <textarea placeholder="Write a comment" />
    </article>
  );
}
