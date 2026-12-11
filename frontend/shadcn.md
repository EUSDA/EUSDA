# What we will learn

- **Basic elements** - Button, Badge, Separator, Skeleton
- **Forms** - Input, Textarea, Checkbox, Radio Group, Select, Switch, Label
- **Overlays** - Dialog, Alert Dialog, Sheet, Popover, Tooltip
= **Navigation** - Tabs, Breadcrumb, Navigation Menu, Sidebar
- **Data display** - Table, Card, Avatar, Accordion
- **Feedback** - Alert, Sonner, Progress, Spinner
= **Advanced** - Calendar, Date Picker, Command, Data Table

## We will also cover:

- Customizing themes and CSS variables.
- Dark and light mode.
- Responsive layouts.
- Creating reusable components.
- Combining shadcn/ui with React Hook Form and Zod.
- Building complete dashboards.

Our first component: Button

## Starting here

- Button variants
  - Default Secondary Destructive Outline Ghost Link

- Button sizes
  - Small Default Large

- **We will cover**:
- Button variants and sizes.
- Icons inside buttons using Lucide React.
- Loading and disabled states.
- Event handling with onClick.
- Custom styling using Tailwind.
- Rendering buttons as links.
- Creating reusable button components.

## What to understand in shadcn/Base UI

- I recommend studying these concepts in this order:

1. React children prop.
2. Component nesting and composition.
3. Compound component pattern.
4. Controlled vs uncontrolled components.
5. Context API and shared component state.
6. Slot and render composition.
7. Polymorphic components.

## Avatar

- Use the following composition to build an `Avatar`.

Avatar
├── AvatarImage
├── AvatarFallback
└── AvatarBadge

- Use the following composition to build an `AvatarGroup`.

AvatarGroup
├── Avatar
│   ├── AvatarImage
│   ├── AvatarFallback
│   └── AvatarBadge
├── Avatar
│   ├── AvatarImage
│   ├── AvatarFallback
│   └── AvatarBadge
└── AvatarGroupCount

## Card

- Use the following composition to build a `card`.

Card
├── CardHeader
│   ├── CardTitle
│   ├── CardDescription
│   └── CardAction
├── CardContent
└── CardFooter

## darkMode

### **Important things to understand when building real applications**

- There are a few details worth knowing beyond the basic implementation.

#### 1. Theme provider placement

Your ThemeProvider should wrap your application near the root.

Don't create separate theme providers for your navbar, sidebar and dashboard. You want one shared theme state.

#### 2. Flash of incorrect theme

Because useEffect runs after React renders, a user may briefly see the wrong theme before the effect applies the saved preference.

For production applications, consider applying the saved theme before the page paints using an early initialization script.

#### 3. System preference changes

The basic shadcn Vite example checks the operating system preference when the theme effect runs. If you want the application to react immediately when the OS theme changes while the application is open, add a matchMedia change listener.

## Carousel

- Use the following composition to build a Carousel.

Carousel
├── CarouselContent
│   ├── CarouselItem
│   └── CarouselItem
├── CarouselPrevious
└── CarouselNext