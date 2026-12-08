# "See the design" on the demo app: the first answer

Produced by `createCodeReader({ root: "apps/demo" }).design()` (task 06a) with no configuration, on 2026-12-05. The demo has no design document, so the Rules section says so.

## Size

- 7283 characters.
- **1821 tokens at 4 characters per token**, the stated method (`estimateTokens` in `packages/code-reader`).
- 2428 tokens at a stricter 3 characters per token, which code-heavy text can approach. Both are under 2,500.
- No tokenizer was used: `@anthropic-ai/tokenizer` is not installed and not in the local package store, and no API key was available for the token-counting endpoint.
- The answer is built to a budget of 7,500 characters: header, tokens and rules first, then building blocks in order of use until the budget is spent, then the rest as names with counts.

## The answer, verbatim

```text
# The app's design
The building blocks this app uses, read from its source: 79 components in 29 files, most used first.
Write UI with them in the same JSX. Examples are the app's own markup, shortened (… marks a cut).
designSearch("words") finds others; designDetail("Name") gives all props, nesting and more examples.

## Building blocks (14 of 58, by uses)

Table · @mantine/core · 5 uses in 5 files
  family, 68 uses: Table.Td 22, Table.Th 19, Table.Tr 9, Table.Tbody 5, Table.ScrollContainer 4, Table.Thead 4
  usual props: verticalSpacing="sm" 5, highlightOnHover={true} 3, striped 1
  e.g. src/screens/Customers.tsx:34
    <Table verticalSpacing="sm" highlightOnHover>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Company</Table.Th>
          <Table.Th>Contact</Table.Th>
          …
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {customers.map((customer) => (<Table.Tr key={customer.id}>
          <Table.Td>…</Table.Td>
          <Table.Td>…</Table.Td>
          …
        </Table.Tr>))}
      </Table.Tbody>
    </Table>

Text · @mantine/core · 33 uses in 10 files
  usual props: size="sm" 28, c="dimmed" 18, fw={500} 6, className="app-stat-value" 4, mb="lg" 2
  e.g. src/components/AppLayout.tsx:77
    <Text size="xs" c="dimmed" px="sm">Tallyhouse · Acme Workspace</Text>

Group · @mantine/core · 20 uses in 11 files
  usual props: justify="space-between" 14, gap="sm" 6, wrap="nowrap" 3, align 1, className 1
  e.g. src/components/PageHeader.tsx:12
    <Group className="app-page-header" justify="space-between" align="flex-end">
      <Stack gap={4}>
        <Title order={1} size="h2">{title}</Title>
        {description && (<Text c="dimmed" size="sm">{description}</Text>)}
      </Stack>
      {actions && <Group gap="sm">{actions}</Group>}
    </Group>

Grid · @mantine/core · 5 uses in 3 files
  family, 18 uses: Grid.Col 13
  e.g. src/screens/settings/ProfileSettings.tsx:66
    <Grid>
      <Grid.Col span={{ base: 12, sm: 6 }}>
        <TextInput label="Card number" inputMode="numeric" autoComplete="cc-number" key={form.key("cardNumber")} … />
      </Grid.Col>
    </Grid>

SectionCard · app, src/components/SectionCard.tsx · 16 uses in 9 files
  props: title: string, description?: string, action?: ReactNode, children: ReactNode, padded?: boolean = true
  e.g. src/screens/Dashboard.tsx:55
    <SectionCard title="Customers" description="Active accounts">
      <Text className="app-stat-value">{customers.length}</Text>
    </SectionCard>

Button · @mantine/core · 12 uses in 5 files
  usual props: onClick 7, loading 6, variant="default" 6, color="red" 4, disabled 3
  e.g. src/screens/NewCustomer.tsx:95
    <Button variant="default" component={Link} to="/customers">Cancel</Button>

PageHeader · app, src/components/PageHeader.tsx · 9 uses in 8 files
  props: title: string, description?: string, actions?: ReactNode
  e.g. src/screens/NewCustomer.tsx:58
    <PageHeader title="New customer" description="Add a company you want to send invoices to." />

Stack · @mantine/core · 8 uses in 6 files
  usual props: gap="xs" 5, align 1, mt 1
  e.g. src/screens/NotFound.tsx:9
    <Stack align="center" mt={80} gap="xs">
      <Title order={1} size="h2">
        {notFound ? "Page not found" : "Something went wrong"}
      </Title>
      <Text c="dimmed">{notFound ? "The page you're looking for doesn't exist." : …</Text>
      <Anchor component={Link} to="/">Go to the dashboard</Anchor>
    </Stack>

Menu · @mantine/core · 1 use in 1 file
  family, 7 uses: Menu.Item 3, Menu.Divider 1, Menu.Dropdown 1, Menu.Target 1
  usual props: position 1, withinPortal 1
  e.g. src/screens/settings/TeamSettings.tsx:75
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <ActionIcon variant="subtle" color="gray" aria-label={`Actions for ${member.name}`}>
          <IconDots size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        {…}
        <Menu.Divider />
        …
      </Menu.Dropdown>
    </Menu>

TextInput · @mantine/core · 7 uses in 3 files
  usual props: label="Email" 6, withAsterisk={true} 3, type="email" 2, aria-label 1, autoComplete 1
  e.g. src/screens/NewCustomer.tsx:85
    <TextInput label="Email" type="email" withAsterisk key={form.key("email")} {...form.getInputProps("email")} />

AppShell · @mantine/core · 1 use in 1 file
  family, 6 uses: AppShell.Section 2, AppShell.Header 1, AppShell.Main 1, AppShell.Navbar 1
  usual props: header 1, navbar 1, padding 1
  e.g. src/components/AppLayout.tsx:33
    <AppShell header={{ height: 60 }} navbar={…} padding={0}>
      <AppShell.Header px="md">
        <Group h="100%" justify="space-between">
          <Group gap="sm">…</Group>
          <Group gap="xs">…</Group>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="sm">
        <AppShell.Section grow component={ScrollArea}>
          {NAV_ITEMS.map((item) => (<NavLink key={item.to} component={RouterNavLink} to={item.to} label={item.label} leftSection={<item.icon … />} … />))}
        </AppShell.Section>
        <AppShell.Section>
          <Text size="xs" c="dimmed" px="sm">Tallyhouse · Acme Workspace</Text>
        </AppShell.Section>
      </AppShell.Navbar>
      …
    </AppShell>

Anchor · @mantine/core · 5 uses in 4 files
  usual props: component 5, to="/invoices" 5, size="sm" 3, display 1, fw 1
  e.g. src/screens/InvoiceDetail.tsx:184
    <Anchor component={Link} to="/invoices" size="sm" mb="xs" display="inline-flex" …>
      <IconArrowLeft size={14} />
      Invoices
    </Anchor>

Avatar · @mantine/core · 3 uses in 3 files
  usual props: color="brand" 3, radius="xl" 3, size="sm" 3, name 2
  e.g. src/screens/settings/TeamSettings.tsx:56
    <Avatar size="sm" radius="xl" name={member.name} color="initials" />

Badge · @mantine/core · 3 uses in 3 files
  usual props: color 3, variant="light" 3, tt="capitalize" 2, radius 1
  e.g. src/components/StatusBadge.tsx:18
    <Badge color={COLORS[status]} variant="light" radius="sm">{LABELS[status]}</Badge>
Also used (uses): Card 3, Message 3, Select 3, Tabs 3, Title 3, Alert 2, ConversationHeader 2, Modal 2, Outlet 2, SimpleGrid 2, StatusBadge 2, ActionIcon 1, Burger 1, Center 1, ChatContainer 1, DateInput 1, IconArrowLeft 1, IconCheck 1, IconDots 1, IconPlus 1, IconSearch 1, IconShieldCheck 1, IconTrash 1, IconUser 1, IconUserMinus 1, InvoiceForm 1, Loader 1, MainContainer 1, MantineProvider 1, MessageInput 1, MessageList 1, Navigate 1, NavLink 1, Notifications 1, NumberInput 1, Pagination 1, PasswordInput 1, Progress 1, RouterProvider 1, SegmentedControl 1, StrictMode 1, Switch 1, Textarea 1, TypingIndicator 1

## Tokens
src/styles/app.css :root
  --app-brand: #4155f0 (used 1)
  --app-brand-soft: #eef0ff (used 1)
  --app-radius: 12px (used 4)
  --app-space: 20px (used 2)
  --app-sidebar-width: 248px (used 0)
  --app-surface: #f7f8fb (used 1)
src/theme.ts createTheme
  primaryColor: "brand"
  colors.brand: ["#eef0ff", "#dadfff", … "#1f34aa"] (10 values)
  defaultRadius: "md"
  fontFamily: "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif"
  headings.fontWeight: "650"
Library variables the app's own styles use: --mantine-color-gray-2 1, --mantine-color-gray-3 1

## Rules
No design document (DESIGN.md) in the project.
```

Read from 29 files and 1 CSS file in 286 ms after the app map was built. The vocabulary holds 79 components; the first answer folds compound members into their family (`Table.Td` under `Table`) and leaves route screens out, so the heading counts 14 of 58 families and single components.

## Nesting, from `designDetail("Table")`

```text
## Family Table, nesting as the app writes it
Table · 5 uses · inside Table.ScrollContainer 4, SectionCard 1 · holds Table.Tbody 5, Table.Thead 4
Table.Td · 22 uses · inside Table.Tr 22 · holds text 11, Text 6, Badge 2, Group 2, Anchor 1
Table.Th · 19 uses · inside Table.Tr 19 · holds text 18
Table.Tr · 9 uses · inside Table.Tbody 5, Table.Thead 4 · holds Table.Td 22, Table.Th 19
Table.Tbody · 5 uses · inside Table 5 · holds Table.Tr 5
Table.ScrollContainer · 4 uses · inside SectionCard 4 · holds Table 4
Table.Thead · 4 uses · inside Table 4 · holds Table.Tr 4
available, not used by the app: Table.Tfoot, Table.Caption, Table.DataRenderer
```

## What a duplicate or legacy component looks like

The demo has none: every component in `src/components/` is used and none shadows a library one. Two things in it come close:

- **A wrapper.** `StatusBadge` (2 uses) wraps Mantine's `Badge` (3 uses, one of them inside `StatusBadge`). Both appear as separate entries. `StatusBadge` shows its one prop with its literal values from the type (`status: "paid" | "open" | "overdue"`), so the model can see it is the app's way of showing an invoice status.
- **Many single-use entries.** Icons, providers (`MantineProvider`, `RouterProvider`, `StrictMode`) and chat parts each have 1 use and land in "Also used". Ranking keeps them out of the main list without anyone curating it.

The fixture `packages/code-reader/fixtures/vocab` has a real duplicate: an old `Button` in `src/legacy/` next to the `Button` from the component package. When two different components are written with the same name, both entries get the source in their id, and the legacy one ranks by its own uses:

```text
Button (design-kit) · design-kit · 3 uses in 2 files
  usual props: variant 3, disabled 1, size 1
  e.g. src/screens/Home.tsx:18
    <Button variant="filled" size="sm">Invite</Button>

Button (src/legacy/Button.tsx) · app, src/legacy/Button.tsx · 1 use in 1 file
  Old button from the first version of the app.
  props: children: ReactNode, primary?: boolean
  e.g. src/screens/Settings.tsx:19
    <Button primary>Old save</Button>
```

`designDetail("Button")` returns both, starting with:

```text
2 different components are named Button:

# Button (design-kit)
from design-kit · 3 uses in 2 files
```

With `exclude: ["src/legacy"]` the legacy entry is gone from every answer, and the package one keeps the plain name:

```text
Button · design-kit · 3 uses in 2 files
  usual props: variant 3, disabled 1, size 1
  e.g. src/screens/Home.tsx:18
    <Button variant="filled" size="sm">Invite</Button>
```

So in a messy codebase a duplicate shows as two entries with the same name, each with its origin, use count and its own doc comment if there is one. The model judges which to use from those facts; the exclude list removes a folder when the owner wants it gone.
