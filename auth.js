/* Browser authentication client. Authorization is enforced by Supabase RLS, not by hiding UI. */
(() => {
  const $ = (id) => document.getElementById(id);
  const configReady = window.supabase && window.ABF_SUPABASE_URL &&
    window.ABF_SUPABASE_ANON_KEY &&
    !window.ABF_SUPABASE_URL.includes("YOUR-PROJECT") &&
    !window.ABF_SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");
  const warning = $("config-warning");
  if (!configReady) { warning.hidden = false; $("submit-button").disabled = true; return; }

  const client = window.supabase.createClient(
    window.ABF_SUPABASE_URL,
    window.ABF_SUPABASE_ANON_KEY,
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
  );

  let mode = "signin";
  const message = (text, type = "") => {
    const el = $("message"); el.textContent = text; el.className = "notice " + type; el.hidden = !text;
  };
  const setMode = (next) => {
    mode = next;
    const signup = mode === "signup";
    $("form-title").textContent = signup ? "Create customer account" : "Welcome back";
    $("form-description").textContent = signup ? "Register as a customer. Staff and owner accounts are created by the administrator." : "Sign in to continue to your account.";
    $("name-label").hidden = !signup;
    $("full-name").required = signup;
    $("password").autocomplete = signup ? "new-password" : "current-password";
    $("submit-button").textContent = signup ? "Create account" : "Sign in";
    $("mode-toggle").textContent = signup ? "Already registered? Sign in" : "Create a customer account";
    $("reset-button").hidden = signup;
    message("");
  };
  $("mode-toggle").addEventListener("click", () => setMode(mode === "signin" ? "signup" : "signin"));

  async function showAccount() {
    const { data: { user }, error } = await client.auth.getUser();
    if (error || !user) { $("account-panel").hidden = true; $("auth-form").hidden = false; return; }
    const { data: profile, error: profileError } = await client.from("profiles")
      .select("full_name, role").eq("id", user.id).single();
    $("auth-form").hidden = true;
    $("mode-toggle").hidden = true;
    $("reset-button").hidden = true;
    $("account-panel").hidden = false;
    if (profileError || !profile) {
      $("account-title").textContent = "Account created";
      $("account-detail").textContent = "Your profile is being prepared. Contact the shop if this continues.";
      return;
    }
    const roleNames = { owner: "Owner", staff: "Staff", customer: "Customer" };
    $("account-title").textContent = "Welcome, " + (profile.full_name || user.email);
    $("account-detail").textContent = "Signed in as " + (roleNames[profile.role] || "Customer") + ". Your access is controlled by your assigned account role.";
  }

  $("auth-form").addEventListener("submit", async (event) => {
    event.preventDefault(); message("");
    const email = $("email").value.trim().toLowerCase();
    const password = $("password").value;
    const button = $("submit-button"); button.disabled = true;
    try {
      if (mode === "signup") {
        const fullName = $("full-name").value.trim();
        if (!fullName) throw new Error("Please enter your full name.");
        const { data, error } = await client.auth.signUp({
          email, password, options: { data: { full_name: fullName } }
        });
        if (error) throw error;
        if (data.session) await showAccount();
        else message("Registration received. Check your email to confirm your account, then sign in.", "success");
      } else {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await showAccount();
      }
    } catch (error) { message(error.message || "Unable to complete authentication.", "error"); }
    finally { button.disabled = false; }
  });

  $("reset-button").addEventListener("click", async () => {
    const email = $("email").value.trim().toLowerCase();
    if (!email) { message("Enter your email address first.", "error"); return; }
    const redirectTo = new URL("auth.html", window.location.href).href;
    const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
    message(error ? error.message : "If the account exists, a password reset email has been sent.", error ? "error" : "success");
  });
  $("signout-button").addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) { message(error.message, "error"); return; }
    $("account-panel").hidden = true; $("auth-form").hidden = false;
    $("mode-toggle").hidden = false; setMode("signin"); message("You have signed out.", "success");
  });
  client.auth.onAuthStateChange((_event, session) => {
    if (!session) { $("account-panel").hidden = true; $("auth-form").hidden = false; }
  });
  showAccount();
})();
