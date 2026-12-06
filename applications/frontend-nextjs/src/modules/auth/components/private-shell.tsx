"use client";

import { Flex, Layout } from "antd";
import type { ReactNode } from "react";

import type { Locale } from "@/lib/i18n/locale";
import { messages } from "@/lib/i18n/messages";

const { Header, Content, Footer } = Layout;

type PrivateShellProps = {
  locale: Locale;
  email: string;
  controls: ReactNode;
  children: ReactNode;
};

export function PrivateShell({ locale, email, controls, children }: PrivateShellProps) {
  return (
    <Layout className="private-shell" lang={locale}>
      <Header className="private-header">
        <div className="private-width private-nav">
          <Flex justify="space-between" align="center" wrap="wrap" gap="middle">
            <div className="private-identity">
              <strong>Engineering Playground</strong>
              <p>{email}</p>
            </div>
            <Flex align="center" wrap="wrap" gap="middle">{controls}</Flex>
          </Flex>
        </div>
      </Header>
      <Content className="private-width private-content">{children}</Content>
      <Footer className="private-footer">
        Engineering Playground · {messages[locale].privateFooter}
      </Footer>
    </Layout>
  );
}
