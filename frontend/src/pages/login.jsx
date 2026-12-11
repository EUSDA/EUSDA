import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
  User,
} from "lucide-react";
import toast from "react-hot-toast";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import API from "@/API/api";
import { useAuth } from "@/hooks/useAuth";
import ThemeToggle from "@/components/ThemeToggle";

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [formData, setFormData] = useState({
    username: "",
    password: "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (errorMessage) setErrorMessage("");
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    try {
      setIsLoading(true);
      const res = await API.post("admin/login", formData);
      const token = res?.data?.token;
      const userData = res?.data?.user;

      if (!token || !login(token, userData)) {
        const msg = "Invalid authentication response received from server.";
        setErrorMessage(msg);
        toast.error(msg);
        return;
      }

      const redirectTarget = location.state?.from?.pathname || "/dashboard";
      navigate(redirectTarget === "/login" ? "/dashboard" : redirectTarget, {
        replace: true,
      });
    } catch (error) {
      const msg =
        error?.response?.data?.message ||
        "Unable to sign in. Please check your credentials and try again.";
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-svh items-center justify-center overflow-hidden bg-muted/40 px-4 py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklch,var(--primary)_12%,transparent),transparent_60%)]"
      />

      <div className="fixed right-4 top-4 z-20 rounded-full border border-border bg-background/80 p-1 shadow-sm backdrop-blur">
        <ThemeToggle />
      </div>

      <Card className="relative z-10 mt-8 w-full max-w-sm overflow-visible border-border/80 bg-card/95 pt-14 shadow-xl backdrop-blur-sm">
        <div className="absolute -top-12 left-1/2 flex h-24 w-24 -translate-x-1/2 items-center justify-center rounded-full border border-border/80 bg-white p-2 shadow-lg ring-4 ring-background">
          <img
            src="/eusda-logo.png"
            alt="EUSDA"
            className="h-full w-full rounded-full object-contain"
          />
        </div>

        <div className="flex flex-col items-center gap-1 px-6 text-center">
          <h1 className="text-xl font-semibold tracking-tight">EUSDA Treasury</h1>
          <p className="text-xs text-muted-foreground">
            Sign in to access the financial dashboard
          </p>
        </div>

        <CardContent>
          <form onSubmit={handleSubmit}>
            <div className="flex flex-col gap-4">
              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="grid gap-2">
                <Label htmlFor="username">Username</Label>
                <div className="group relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
                  <Input
                    id="username"
                    name="username"
                    type="text"
                    placeholder="userName"
                    value={formData.username}
                    onChange={handleChange}
                    autoComplete="username"
                    className="h-10 pl-10"
                    required
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="password">Password</Label>
                <div className="group relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary" />
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="********"
                    value={formData.password}
                    onChange={handleChange}
                    autoComplete="current-password"
                    className="h-10 pl-10 pr-10"
                    required
                  />

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="size-4 text-muted-foreground" />
                    ) : (
                      <Eye className="size-4 text-muted-foreground" />
                    )}
                  </Button>
                </div>
              </div>

              <Button
                type="submit"
                className="mt-1 h-10 w-full bg-primary font-medium text-primary-foreground shadow-sm hover:bg-primary/90"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Login"
                )}
              </Button>
            </div>
          </form>
        </CardContent>

        <CardFooter className="justify-center gap-2 py-3.5 text-center text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5 shrink-0 text-primary" />
          <span> A Place To Be. CP Department 2026/2027.</span>
        </CardFooter>
      </Card>
    </div>
  );
}
