import LoginForm from "./LoginForm";

export default async function LoginPage({ searchParams }) {
  const params = (await searchParams) || {};
  const initialError =
    typeof params.error === "string" ? params.error : "";
  const initialInfo = typeof params.info === "string" ? params.info : "";

  return <LoginForm initialError={initialError} initialInfo={initialInfo} />;
}
