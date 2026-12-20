import { Suspense } from "react";
import SignIn from "../../components/SignIn";

export default function GirisPage() {
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  );
}
