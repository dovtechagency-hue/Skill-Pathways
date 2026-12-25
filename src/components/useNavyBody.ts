import { useEffect } from "react";

/** Navy brand background for welcome, sign-in and done screens. */
export function useNavyBody() {
  useEffect(() => {
    document.body.classList.add("navy");
    return () => document.body.classList.remove("navy");
  }, []);
}
