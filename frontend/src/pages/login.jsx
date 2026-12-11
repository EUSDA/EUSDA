import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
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
    <div className="relative flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <div className="fixed right-4 top-4 rounded-full border border-border bg-background/80 p-1 shadow-sm backdrop-blur">
        <ThemeToggle />
      </div>

      <Card className="w-full max-w-sm shadow-sm">
        <div className="flex flex-col items-center justify-center gap-2 pt-2">
          <div className="h-24 w-24 overflow-hidden rounded-full bg-primary/5 p-2">
            <img
              src="/eusda-logo.ico"
              alt="EUSDA"
              className="h-full w-full object-contain"
            />
          </div>
          <div className="text-center">
            <h1 className="text-lg font-semibold tracking-tight">EUSDA Treasury</h1>
            <p className="text-xs text-muted-foreground">
              Sign in to access the financial dashboard
            </p>
          </div>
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
                <Label htmlFor="username">User name</Label>
                <Input
                  id="username"
                  name="username"
                  type="text"
                  placeholder="Enter your user name"
                  value={formData.username}
                  onChange={handleChange}
                  autoComplete="username"
                  required
                />
              </div>

              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link
                    to="/forgot-password"
                    className="text-xs text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>

                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter your password"
                    value={formData.password}
                    onChange={handleChange}
                    autoComplete="current-password"
                    className="pr-10"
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
                className="mt-1 w-full bg-primary text-primary-foreground hover:bg-primary/90"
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

        <CardFooter className="flex-col gap-3">
          <p className="text-center text-xs text-muted-foreground">
            Authorized treasury &amp; super-admin access only.
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
