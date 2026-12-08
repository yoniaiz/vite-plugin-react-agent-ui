import { Link, Outlet } from "@tanstack/react-router";

const posts = [{ id: "1", title: "Hello" }];

export function PostsLayout() {
  return (
    <div>
      <h2>Posts</h2>
      <Outlet />
    </div>
  );
}

export function PostsIndex() {
  return (
    <ul>
      {posts.map((post) => (
        <li key={post.id}>
          <Link to="/posts/$postId" params={{ postId: post.id }}>
            {post.title}
          </Link>
        </li>
      ))}
    </ul>
  );
}
