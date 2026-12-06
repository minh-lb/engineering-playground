"use client";

import { Flex, Layout } from "antd";
import type { ReactNode } from "react";

import type { Locale } from "@/lib/i18n/locale";
import { messages } from "@/lib/i18n/messages";
import { PrivateNavigation } from "./private-navigation";

const { Header, Content, Footer } = Layout;

type PrivateShellProps = {
  locale: Locale;
  canViewAuditLogs: boolean;
  controls: ReactNode;
  children: ReactNode;
};

export function PrivateShell({ locale, canViewAuditLogs, controls, children }: PrivateShellProps) {
  return (
    <Layout className="private-shell" lang={locale}>
      <Header className="private-header">
        <div className="private-width private-nav">
          <strong className="private-brand">Playground</strong>
          <PrivateNavigation locale={locale} canViewAuditLogs={canViewAuditLogs} />
          <Flex className="private-controls" align="center" gap="small">{controls}</Flex>
        </div>
      </Header>
      <Content className="private-width private-content">{children}</Content>
      <Footer className="private-footer">
        Engineering Playground · {messages[locale].common.privateFooter}
      </Footer>
    </Layout>
  );
}
