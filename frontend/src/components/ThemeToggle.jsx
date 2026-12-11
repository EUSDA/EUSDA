import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";

const ThemeToggle = () => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
      title={`Switch to ${isDark ? "light" : "dark"} mode`}
      className="flex h-14 w-10 flex-col items-center justify-center gap-1 rounded-full
                 bg-background text-muted-foreground
                 transition-colors duration-200
                 hover:border-primary/40 hover:text-foreground
                 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Sun
        className={`size-4 transition-all duration-300 ${
          isDark ? "text-muted-foreground/40" : "text-amber-500"
        }`}
      />
      <span className="h-px w-4 bg-green-300" />
      <Moon
        className={`size-4 transition-all duration-300 ${
          isDark ? "text-sky-400" : "text-muted-foreground/40"
        }`}
      />
    </button>
  );
};

export default ThemeToggle;
