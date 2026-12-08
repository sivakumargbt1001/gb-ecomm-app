import { SignInRequired } from "../../../src/components/account/sign-in-required";
import { SourceEditor } from "../../../src/components/sourcing/source-editor";

export default function NewSourceScreen() {
  return (
    <SignInRequired>
      <SourceEditor />
    </SignInRequired>
  );
}
