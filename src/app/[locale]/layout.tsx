import type { Metadata } from 'next'
import { NextIntlClientProvider } from 'next-intl'
import { getMessages } from 'next-intl/server'
import { notFound } from 'next/navigation'
import '../globals.css'
import { Toaster } from '@/components/ui/toaster'
import { PostHogProvider } from '@/components/tracking/PostHogProvider'
import { InternationalizationTracker } from '@/components/tracking/InternationalizationTracker'
import { ThemeProvider } from '@/providers/ThemeProvider'
import { Canvas3DProvider } from '@/providers/Canvas3DProvider'
import { AuthProvider } from '@/providers/AuthProvider'
import { locales } from '@/i18n/config'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://echuu.xyz';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Echuu: AI Vtubing',
    template: '%s | Echuu',
  },
  description: 'Echuu! 你的 AI 虚拟主播出道神器！✨ 只要一个摄像头，捏好的 VRM 崽崽就能动起来～ 0门槛一键开播，和大家贴贴互动！快来开启你的异世界直播之旅吧！(≧∇≦)/',
  keywords: 'Echuu, AI VTuber, 虚拟主播, 动捕, 动作捕捉, 直播, VRM, 3D 形象, 二次元, 虚拟出道',
  authors: [{ name: 'Echuu' }],
  creator: 'Echuu',
  openGraph: {
    type: 'website',
    locale: 'zh_CN',
    url: SITE_URL,
    siteName: 'Echuu: AI Vtubing',
    title: 'Echuu: AI Vtubing',
    description: 'Echuu! 你的 AI 虚拟主播出道神器！✨ 只要一个摄像头，捏好的 VRM 崽崽就能动起来～ 0门槛一键开播，和大家贴贴互动！',
    images: [
      {
        url: '/logo.svg',
        width: 512,
        height: 512,
        alt: 'Echuu',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Echuu: AI Vtubing',
    description: 'Echuu! 你的 AI 虚拟主播出道神器！✨ 只要一个摄像头，捏好的 VRM 崽崽就能动起来～ 0门槛一键开播，和大家贴贴互动！',
    images: ['/logo.svg'],
  },
  icons: {
    icon: '/favicon.svg',
  },
}

interface RootLayoutProps {
  children: React.ReactNode
  params: { locale?: string }
}

export default async function RootLayout({
  children,
  params = {}
}: RootLayoutProps) {
  try {
    const locale = params?.locale ?? 'zh'
    // 验证语言是否支持
    if (!locale || !locales.includes(locale as any)) {
      notFound();
    }

    // 获取消息，传递正确的 locale 参数
    const messages = await getMessages({ locale }).catch(() => {
      console.warn(`Failed to load messages for locale: ${locale}`)
      return {}
    });

    return (
      <NextIntlClientProvider messages={messages}>
        <PostHogProvider>
          <ThemeProvider>
            <AuthProvider>
              <Canvas3DProvider>
                <InternationalizationTracker currentLocale={locale} />
                {children}
                <Toaster />
              </Canvas3DProvider>
            </AuthProvider>
          </ThemeProvider>
        </PostHogProvider>
      </NextIntlClientProvider>
    )
  } catch (error) {
    console.error('Error in RootLayout:', error)
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">加载错误</h1>
          <p className="text-gray-600">页面加载时发生错误，请刷新页面重试。</p>
        </div>
      </div>
    )
  }
} 