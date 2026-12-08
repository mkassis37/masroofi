import { Linking, Pressable, type PressableProps } from "react-native";

type ExternalLinkProps = Omit<PressableProps, "onPress"> & {
  href: string;
  onPress?: () => void;
};

export function ExternalLink({ href, onPress, children, ...props }: ExternalLinkProps) {
  return (
    <Pressable
      {...props}
      accessibilityRole="link"
      onPress={async () => {
        onPress?.();
        await Linking.openURL(href);
      }}
    >
      {children}
    </Pressable>
  );
}
