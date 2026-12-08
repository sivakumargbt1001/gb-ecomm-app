import { useLocalSearchParams } from "expo-router";

import { SignInRequired } from "../../../src/components/account/sign-in-required";
import { SourceEditor } from "../../../src/components/sourcing/source-editor";

export default function SourceScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <SignInRequired>
      <SourceEditor sourceId={id} />
    </SignInRequired>
  );
}
