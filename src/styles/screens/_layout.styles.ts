import { themedStyles } from "@/theme";

export const styles = themedStyles((Colors) => ({
  root: {
    flex: 1,
  },
  bootLoader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Colors.paper,
    padding: 24,
  },
  setupTitle: {
    color: Colors.ink,
    marginBottom: 8,
    textAlign: "center",
  },
  setupText: {
    color: Colors.muted,
    textAlign: "center",
    maxWidth: 480,
  },
}));
