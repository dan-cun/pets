import { Component } from "react";
import type { ReactNode } from "react";

/** 懒加载失败只影响当前面板，保留旅行清单和返回入口。 */
export class PanelBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <div className="j-notice amber" role="alert">
          这个面板暂时打不开，可能还没有缓存所需资源。核心旅行清单仍然可用。
          <button
            className="j-text-button"
            onClick={() => window.location.reload()}
          >
            联网后刷新重试
          </button>
        </div>
      );
    return this.props.children;
  }
}
