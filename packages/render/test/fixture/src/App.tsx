import { Anchor, Button, createTheme, Group, MantineProvider, Stack, Text, Title, type MantineColorsTuple } from "@mantine/core";
import { BrowserRouter, Link, Route, Routes } from "react-router";

const forest: MantineColorsTuple = ["#e6fbf3", "#d2f2e6", "#a6e3cc", "#76d3b0", "#4fc699", "#37be8b", "#0b8a6a", "#1f9e70", "#138c62", "#007a53"];

const theme = createTheme({ primaryColor: "forest", colors: { forest }, primaryShade: 6 });

function Home() {
  return (
    <Stack>
      <Title order={1}>Home</Title>
      <Text>Welcome to the fixture.</Text>
      <Button component={Link} to="/reports">
        Open reports
      </Button>
    </Stack>
  );
}

function Reports() {
  return (
    <Stack>
      <Title order={1}>Reports</Title>
      <Text c="dimmed">Nothing here yet.</Text>
    </Stack>
  );
}

export function App() {
  return (
    <MantineProvider theme={theme}>
      <BrowserRouter>
        <Group p="md" gap="md">
          <Anchor component={Link} to="/">
            Home
          </Anchor>
          <Anchor component={Link} to="/reports">
            Reports
          </Anchor>
        </Group>
        <Stack p="md">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/reports" element={<Reports />} />
          </Routes>
        </Stack>
      </BrowserRouter>
    </MantineProvider>
  );
}
