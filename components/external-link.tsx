import { Linking, Pressable, type PressableProps } from "react-native";

type ExternalLinkProps = Omit<PressableProps, "onPress"> & {
  href: string;
  onPress?: PressableProps["onPress"];
};

export function ExternalLink({ href, onPress, children, ...props }: ExternalLinkProps) {
  return (
    <Pressable
      {...props}
      accessibilityRole="link"
      onPress={async (event) => {
        onPress?.(event);
        if (!event.defaultPrevented) {
          await Linking.openURL(href);
        }
      }}
    >
      {children}
    </Pressable>
  );
}
