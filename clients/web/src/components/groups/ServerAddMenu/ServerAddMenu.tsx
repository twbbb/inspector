import { Button, Menu } from "@mantine/core";
import { RiArrowDownSLine } from "react-icons/ri";

export interface AddServerMenuProps {
  onAddManually: () => void;
  onImportConfig: () => void;
  onImportServerJson: () => void;
}

export function ServerAddMenu({
  onAddManually,
  onImportConfig,
  onImportServerJson,
}: AddServerMenuProps) {
  const Icon = RiArrowDownSLine;
  return (
    <Menu>
      <Menu.Target>
        <Button rightSection={<Icon size={20} />}>添加服务器</Button>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item onClick={onAddManually}>手动添加</Menu.Item>
        <Menu.Item onClick={onImportConfig}>从客户端配置导入</Menu.Item>
        <Menu.Item onClick={onImportServerJson}>
          从注册表配置导入
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
