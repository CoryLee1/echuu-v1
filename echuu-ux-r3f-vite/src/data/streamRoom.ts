/** 主播直播间各工具的设置面板（monitor）配置 —— Figma 1147:1991/2096/2194/2292/2390。 */

export type MonitorFieldType = 'input' | 'select' | 'textarea';

export type MonitorField = {
  label: string;
  type: MonitorFieldType;
  options?: string[];
  placeholder?: string;
  defaultValue?: string;
  rows?: number;
};

export type MonitorConfig = {
  fields: MonitorField[];
  submit: string;
};

/** 这些工具点击后打开左侧设置面板；'webcam' 仅切换摄像头动捕，无面板。 */
export const streamMonitors: Record<string, MonitorConfig> = {
  character: {
    fields: [
      { label: '名称', type: 'input', defaultValue: 'Cathy' },
      {
        label: '声音',
        type: 'select',
        options: ['Cute Girl Voice', 'Soft Whisper', 'Bright Idol', 'Night Radio', 'Crystal Soprano'],
      },
      { label: '模型', type: 'select', options: ['Cathy VRM', 'Cory VRM', 'Upload new model…'] },
      {
        label: '背景',
        type: 'textarea',
        rows: 2,
        defaultValue:
          'Born at the edge of data and dreams, she learned language through silent companionship.',
      },
      {
        label: '人物设定',
        type: 'textarea',
        rows: 3,
        defaultValue:
          'A gentle yet alert catgirl observer, playful on the surface, quietly perceptive of human emotions.',
      },
    ],
    submit: '确认',
  },
  live: {
    fields: [
      { label: '直播平台', type: 'select', options: ['Bilibili', 'YouTube', 'Twitch', 'TikTok Live'] },
      { label: 'Stream Key', type: 'input', placeholder: 'xxxx-xxxx-xxxx-xxxx' },
    ],
    submit: '开播',
  },
  sound: {
    fields: [
      { label: 'BGM 背景音', type: 'select', options: ['Lo-fi rain', 'Night cafe', 'Synth dream', 'None'] },
      {
        label: '人声音色',
        type: 'select',
        options: ['Cute Girl Voice', 'Soft Whisper', 'Bright Idol', 'Night Radio'],
      },
    ],
    submit: '确认',
  },
  scene: {
    fields: [
      { label: 'HDR', type: 'select', options: ['Into the Clouds', 'Sunset Bay', 'Studio Soft', 'Night City'] },
      { label: '3D Scene', type: 'select', options: ['Sky Platform', 'Bedroom', 'Cafe Corner', 'Void'] },
    ],
    submit: '确认',
  },
};

/** Calendar Memory 月历配置 —— Figma 1147:2390 显示 May 2023，高亮 17 号。 */
export const calendarMemory = {
  monthLabel: 'May 2023',
  /** 当月 1 号是星期几（0=周日）。2023-05-01 为周一。 */
  firstWeekday: 1,
  daysInMonth: 31,
  highlightDay: 17,
};
