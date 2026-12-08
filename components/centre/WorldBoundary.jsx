"use client";

import { Component } from "react";

// If the 3D world fails, the page must still work: show the quiet fallback backdrop and say what broke,
// instead of leaving a black screen.
export default class WorldBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error("The 3D world failed to render:", error, info?.componentStack);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <>
        <div className="centre-fallback" aria-hidden="true" />
        <p className="world-error" role="status">
          The 3D building couldn&apos;t load ({String(this.state.error?.message ?? this.state.error).slice(0, 160)}). Everything else still works.
        </p>
      </>
    );
  }
}
