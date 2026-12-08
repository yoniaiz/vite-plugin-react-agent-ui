import { Anchor, Stack, Text, Title } from "@mantine/core";
import { isRouteErrorResponse, Link, useRouteError } from "react-router";

export function NotFoundScreen() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <Stack align="center" mt={80} gap="xs">
      <Title order={1} size="h2">
        {notFound ? "Page not found" : "Something went wrong"}
      </Title>
      <Text c="dimmed">
        {notFound ? "The page you're looking for doesn't exist." : "An unexpected error occurred on this page."}
      </Text>
      <Anchor component={Link} to="/">
        Go to the dashboard
      </Anchor>
    </Stack>
  );
}
