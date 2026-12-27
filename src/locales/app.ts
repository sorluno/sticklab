const en = {
  language: 'Language', close: 'Close', dismiss: 'Dismiss', skip: 'Skip to content',
  titles: {
    landing: 'StickLab — FPV and RC radio diagnostics', app: 'StickLab — RC Diagnostics',
    preview: 'StickLab Preview — Calibration Assistant', demo: 'StickLab — Demo',
  },
  pages: { Monitor: 'Monitor', Diagnostics: 'Diagnostics', Compare: 'Compare' },
  export: 'Export', connect: 'Connect device', connected: 'Connected', empty: 'No device connected',
  prompt: 'Connect a USB joystick and move a stick to begin.',
  preview: 'PREVIEW · Calibration Assistant · Test build',
  missing: 'Diagnostics require four axes. Monitoring available inputs.',
  provisional: 'Axis labels are provisional. Verify each channel in Axis mapping and apply the mapping to enable tests.',
  privacy: 'Read-only · Local processing', recording: 'Recording', unnamed: 'Unnamed gamepad',
}

const ru: typeof en = {
  language: 'Язык', close: 'Закрыть', dismiss: 'Скрыть уведомление', skip: 'Перейти к содержимому',
  titles: {
    landing: 'StickLab — диагностика FPV- и RC-пультов', app: 'StickLab — диагностика пульта',
    preview: 'StickLab — помощник по калибровке · Тестовая сборка', demo: 'StickLab — деморежим',
  },
  pages: { Monitor: 'Монитор', Diagnostics: 'Диагностика', Compare: 'Сравнение' },
  export: 'Экспорт', connect: 'Подключить пульт', connected: 'Подключено', empty: 'Нет подключения',
  prompt: 'Подключите пульт в режиме USB Joystick и пошевелите стиком.',
  preview: 'Помощник по калибровке · Тестовая сборка',
  missing: 'Для диагностики нужны четыре оси. Пока можно следить за доступными осями.',
  provisional: 'Оси назначены предварительно. Проверьте каждый канал в разделе «Назначение осей» и примените раскладку, чтобы запустить тесты.',
  privacy: 'Только чтение · Локальная обработка', recording: 'Идёт запись', unnamed: 'Пульт без названия',
}
export const app = { en, ru }

// Translate only at the UI boundary. Input and analysis continue to report stable messages.
const errors: Record<string, string> = {
  'Device disconnected.': 'Пульт отключён.',
  'Device unavailable.': 'Пульт недоступен.',
  'Device disconnected or changed.': 'Пульт отключён или сменилось устройство.',
  'Invalid axis data. Check the controller output.': 'Некорректные данные осей. Проверьте выходные сигналы пульта.',
  'Measurement canceled because the tab was hidden.': 'Замер отменён, так как вкладка была скрыта.',
  'Input restored. The interrupted measurement was canceled.': 'Сигнал восстановлен. Прерванный замер отменён.',
  'Measurement canceled due to a gap in browser samples.': 'Замер отменён из-за пропуска отсчётов в браузере.',
  'Gamepad API unavailable. Try a current browser on localhost or HTTPS.': 'Gamepad API недоступен. Откройте страницу в современном браузере через localhost или HTTPS.',
  'Gamepad access blocked. Open StickLab in a top-level tab and check browser permissions.': 'Доступ к пульту заблокирован. Откройте StickLab в отдельной вкладке и проверьте разрешения браузера.',
  'No axis data available.': 'Нет данных осей.',
  'Invalid or missing axis data.': 'Данные осей отсутствуют или некорректны.',
  'Invalid sample timing.': 'Неверные временные метки отсчётов.',
  'Invalid sample data.': 'Некорректные данные замера.',
  'Insufficient data or invalid mapping.': 'Недостаточно данных или неверно назначены оси.',
  'Gap in browser samples.': 'Пропуск отсчётов в браузере.',
  'Invalid driven axis.': 'Неверно выбрана проверяемая ось.',
  'Incompatible measurements.': 'Эти замеры нельзя сравнить.',
  'Select results from one source.': 'Выберите результаты из одного источника.',
}

export function russianError(message: string) {
  const suffix = ' Measurement canceled.'
  const canceled = message.endsWith(suffix)
  const base = canceled ? message.slice(0, -suffix.length) : message
  const reason = Object.hasOwn(errors, base) ? errors[base] : 'Не удалось выполнить операцию. Повторите попытку.'
  return reason + (canceled ? ' Замер отменён.' : '')
}
