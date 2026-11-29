import { CellDisplay } from "../../datasets";
import { Button } from "../../../shared/ui";
import type { Preview, PreviewChange } from "../types";
import type { Column } from "@dashboard/data-core";
export function PreviewView({
  preview,
  changes,
  page,
  totalPages,
  onPage,
  columns = [],
}: {
  preview: Preview;
  changes: PreviewChange[];
  page: number;
  totalPages: number;
  onPage(page: number): void;
  columns?: Column[];
}) {
  const s = preview.summary;
  const name = (id: string) =>
    [
      ...preview.schemaChanges.added,
      ...preview.schemaChanges.removed,
      ...preview.schemaChanges.modified.map((item) => item.after),
      ...columns,
    ].find((column) => column.columnId === id)?.name ?? id;
  return (
    <div className="preview-view">
      <div className="stat-grid">
        <div>
          <strong>{s.updatedCellCount}</strong>
          <span>ô đổi giá trị</span>
        </div>
        <div>
          <strong>{s.updatedRowCount}</strong>
          <span>dòng cập nhật</span>
        </div>
        <div>
          <strong>
            +{s.insertedRowCount} / −{s.deletedRowCount}
          </strong>
          <span>dòng thêm/xóa</span>
        </div>
        <div>
          <strong>
            +{s.addedColumnCount} / −{s.removedColumnCount}
          </strong>
          <span>cột thêm/xóa</span>
        </div>
      </div>
      <p>
        Trạng thái: <strong>{preview.status}</strong> · {s.before.rowCount}×
        {s.before.columnCount} → {s.after.rowCount}×{s.after.columnCount}
      </p>
      {!!preview.expiresAt && (
        <p className="muted">
          Hết hạn: {new Date(preview.expiresAt).toLocaleString("vi-VN")}
        </p>
      )}
      {preview.schemaChanges.added.length +
        preview.schemaChanges.removed.length +
        preview.schemaChanges.modified.length >
        0 && (
        <details open>
          <summary>Thay đổi schema</summary>
          <ul>
            {preview.schemaChanges.added.map((column) => (
              <li key={`add-${column.columnId}`}>
                Thêm {column.name} ({column.logicalType})
                {column.lineage ? " · có lineage" : ""}
              </li>
            ))}
            {preview.schemaChanges.removed.map((column) => (
              <li key={`remove-${column.columnId}`}>Xóa {column.name}</li>
            ))}
            {preview.schemaChanges.modified.map((column) => (
              <li key={`modify-${column.columnId}`}>
                {column.after.name}: {column.before.logicalType} →{" "}
                {column.after.logicalType}, vị trí {column.before.position} →{" "}
                {column.after.position}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="diagnostics">
        <p>
          {preview.diagnostics.errorCount} lỗi ·{" "}
          {preview.diagnostics.warningCount} cảnh báo
          {preview.diagnostics.truncated
            ? " · danh sách mẫu đã rút gọn (tối đa 100)"
            : ""}
        </p>
        {[...preview.diagnostics.errors, ...preview.diagnostics.warnings].map(
          (item, index) => (
            <p
              key={index}
              className={
                index < preview.diagnostics.errors.length ? "error" : "muted"
              }
            >
              {item.code}: {item.message}
              {item.rowId ? ` · dòng ${item.rowId}` : ""}
              {item.columnId ? ` · cột ${name(item.columnId)}` : ""}
            </p>
          ),
        )}
      </div>
      {changes.length > 0 && (
        <div className="data-table">
          <table>
            <thead>
              <tr>
                <th>Dòng</th>
                <th>Cột</th>
                <th>Trước</th>
                <th>Sau</th>
              </tr>
            </thead>
            <tbody>
              {changes.flatMap((change) =>
                (change.diffColumnIds.length ? change.diffColumnIds : [""]).map(
                  (column) => (
                    <tr key={`${change.rowId}-${column}`}>
                      <th>
                        {change.beforePosition === null
                          ? "Mới"
                          : change.beforePosition + 1}{" "}
                        →{" "}
                        {change.afterPosition === null
                          ? "Đã xóa"
                          : change.afterPosition + 1}
                      </th>
                      <td>{name(column)}</td>
                      <td>
                        {change.beforeCells && column ? (
                          <CellDisplay cell={change.beforeCells[column]} />
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                      <td>
                        {change.afterCells && column ? (
                          <CellDisplay cell={change.afterCells[column]} />
                        ) : (
                          <span>—</span>
                        )}
                      </td>
                    </tr>
                  ),
                ),
              )}
            </tbody>
          </table>
        </div>
      )}
      {totalPages > 1 && (
        <div className="pagination">
          <Button
            type="button"
            variant="secondary"
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
          >
            Thay đổi trước
          </Button>
          <span>
            Trang thay đổi {page}/{totalPages}
          </span>
          <Button
            type="button"
            variant="secondary"
            disabled={page >= totalPages}
            onClick={() => onPage(page + 1)}
          >
            Thay đổi sau
          </Button>
        </div>
      )}
      {s.usedStatistics.length > 0 && (
        <details>
          <summary>Thống kê toàn cột đã dùng</summary>
          {s.usedStatistics.map((item) => (
            <p key={item.columnId}>
              {name(item.columnId)}:{" "}
              {Object.entries(item)
                .filter(([key]) => key !== "columnId")
                .map(
                  ([key, value]) =>
                    `${key}=${typeof value === "object" ? JSON.stringify(value) : value}`,
                )
                .join(" · ")}
            </p>
          ))}
        </details>
      )}
    </div>
  );
}
