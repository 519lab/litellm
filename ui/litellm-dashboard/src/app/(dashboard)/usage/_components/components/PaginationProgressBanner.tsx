import { ExportOutlined, LoadingOutlined } from "@ant-design/icons";
import { Alert, Button } from "antd";
import type { PaginationProgress } from "../hooks/usePaginatedDailyActivity";

const COPY = {
  spend: { fetching: "spend data", partial: "partial data" },
  agent: { fetching: "agent data", partial: "partial agent data" },
} as const;

interface PaginationProgressBannerProps {
  kind?: keyof typeof COPY;
  isFetchingMore: boolean;
  cancelled: boolean;
  progress: PaginationProgress;
  onCancel: () => void;
}

export function PaginationProgressBanner({
  kind = "spend",
  isFetchingMore,
  cancelled,
  progress,
  onCancel,
}: PaginationProgressBannerProps) {
  return (
    <>
      {isFetchingMore && (
        <Alert
          banner
          type="warning"
          className="mb-2"
          message={
            <div className="flex items-center justify-between">
              <span>
                <LoadingOutlined spin className="mr-2" />
                Currently fetching {COPY[kind].fetching}: fetched {progress.currentPage} / {progress.totalPages} pages.
                Charts will update periodically as data loads. Moving off of this page will stop and reset this. To
                continue using the UI in the meantime,{" "}
                <a href={window.location.href} target="_blank" rel="noopener noreferrer">
                  open a new tab <ExportOutlined />
                </a>
                .
              </span>
              <Button type="primary" danger onClick={onCancel}>
                Stop
              </Button>
            </div>
          }
        />
      )}
      {cancelled && (
        <Alert
          banner
          type="info"
          className="mb-2"
          message={
            <span>
              Showing {COPY[kind].partial} ({progress.currentPage}/{progress.totalPages} pages loaded)
            </span>
          }
        />
      )}
    </>
  );
}
