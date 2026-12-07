import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { EmptyState } from "../components/ui.jsx";
import { useDocumentTitle } from "../lib/hooks.js";

export default function NotFound() {
  useDocumentTitle("Không tìm thấy trang");
  return (
    <div className="container-page max-w-2xl py-16">
      <EmptyState
        icon={Compass}
        title="Không tìm thấy trang"
        action={
          <Link to="/" className="btn btn-primary">
            Về trang chủ
          </Link>
        }
      >
        Đường dẫn có thể đã thay đổi hoặc trang không còn tồn tại.
      </EmptyState>
    </div>
  );
}
