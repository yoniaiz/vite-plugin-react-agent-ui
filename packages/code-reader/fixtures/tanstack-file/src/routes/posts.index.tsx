import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/posts/")({ component: PostsIndex });

function PostsIndex() {
  return <p>Select a post</p>;
}
