import { Modal } from "antd";
import React from "react";
import CreatedKeyDisplay from "../../shared/CreatedKeyDisplay";
import { SectionTitle } from "./formLayout";

interface SaveKeyModalProps {
  readonly apiKey: string;
  readonly open: boolean;
  readonly onOk: () => void;
  readonly onCancel: () => void;
}

const SaveKeyModal = ({ apiKey, open, onOk, onCancel }: SaveKeyModalProps) => (
  <Modal open={open} onOk={onOk} onCancel={onCancel} footer={null}>
    <div className="grid w-full grid-cols-1 gap-2">
      <SectionTitle>Save your Key</SectionTitle>
      <div>
        <CreatedKeyDisplay apiKey={apiKey} />
      </div>
    </div>
  </Modal>
);

export default SaveKeyModal;
