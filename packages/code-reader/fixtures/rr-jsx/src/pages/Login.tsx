import { Button, Checkbox, TextField } from "ui-kit";
import { Navigate } from "react-router";
import { useAuth } from "./useAuth";

export function Login() {
  const user = useAuth();
  if (user) return <Navigate to="/" />;

  return (
    <form>
      <TextField label="Username" name="username" />
      <TextField label="Password" name="password" type="password" />
      <Checkbox label="Remember me" name="remember" />
      <Button type="submit">Sign in</Button>
    </form>
  );
}
