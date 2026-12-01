import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import {
  ArrowLeft,
  ArrowLeftRight,
  Backpack,
  Clock,
  CloudSun,
  HandCoins,
  Languages,
  Plug,
  Siren,
  type LucideIcon,
} from 'lucide-react';
import { Button, Drawer } from '@/components/ui';
import { CurrencyConverter } from '@/features/currency/CurrencyConverter';
import { CountryFactsTool } from '@/features/toolkit/CountryFactsTool';
import { PhrasebookTool } from '@/features/toolkit/PhrasebookTool';
import { TimeZoneTool } from '@/features/toolkit/TimeZoneTool';
import { WeatherTool } from '@/features/toolkit/WeatherTool';
import { pickNextTrip } from '@/features/trips/display';
import { useTripList } from '@/features/trips/useTrips';
import { useToolkit } from './toolkit';

type ToolId = 'currency' | 'phrasebook' | 'weather' | 'time' | 'plugs' | 'emergency' | 'tipping' | 'packing';

interface Tool {
  id: ToolId;
  name: string;
  description: string;
  icon: LucideIcon;
  tone: string;
}

const TOOLS: Tool[] = [
  { id: 'currency', name: 'Currency', description: 'Live rates, 70+ currencies', icon: ArrowLeftRight, tone: 'bg-accent-soft text-accent' },
  { id: 'phrasebook', name: 'Phrasebook', description: 'Key phrases, read aloud', icon: Languages, tone: 'bg-primary-soft text-primary' },
  { id: 'weather', name: 'Weather', description: '7-day forecast', icon: CloudSun, tone: 'bg-sun-soft text-sun' },
  { id: 'time', name: 'Time zones', description: 'Local time anywhere', icon: Clock, tone: 'bg-accent-soft text-accent' },
  { id: 'plugs', name: 'Plug types', description: 'Adapters and voltage', icon: Plug, tone: 'bg-sun-soft text-sun' },
  { id: 'emergency', name: 'Emergency', description: 'Police, ambulance, fire', icon: Siren, tone: 'bg-primary-soft text-primary' },
  { id: 'tipping', name: 'Tipping guide', description: 'What is normal where', icon: HandCoins, tone: 'bg-accent-soft text-accent' },
  { id: 'packing', name: 'Packing list', description: 'Never forget a charger', icon: Backpack, tone: 'bg-sun-soft text-sun' },
];

const VIEWS: Partial<Record<ToolId, () => ReactNode>> = {
  currency: () => <CurrencyConverter />,
  phrasebook: () => <PhrasebookTool />,
  weather: () => <WeatherTool />,
  time: () => <TimeZoneTool />,
  plugs: () => <CountryFactsTool section="plugs" />,
  emergency: () => <CountryFactsTool section="emergency" />,
  tipping: () => <CountryFactsTool section="tipping" />,
};

/** Quick travel tools, one tap away from every screen. */
export function ToolkitDrawer() {
  const { open, setOpen } = useToolkit();
  const [view, setView] = useState<ToolId | null>(null);
  const navigate = useNavigate();
  const { data: trips } = useTripList();

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setView(null);
  };

  const openTool = (tool: Tool) => {
    if (tool.id === 'packing') {
      // Straight to the packing list of the next trip, if there is one
      const next = trips ? pickNextTrip(trips) : undefined;
      onOpenChange(false);
      navigate(next ? `/trips/${next.id}?tab=packing` : '/trips');
      return;
    }
    setView(tool.id);
  };

  const active = view ? TOOLS.find((t) => t.id === view) : undefined;
  const render = view ? VIEWS[view] : undefined;

  if (active && render) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} title={active.name} description={active.description}>
        <Button variant="ghost" size="sm" className="mb-4 -ml-2" onClick={() => setView(null)}>
          <ArrowLeft /> All tools
        </Button>
        {render()}
      </Drawer>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange} title="Toolkit" description="Handy tools for the road.">
      <ul className="grid grid-cols-2 gap-3">
        {TOOLS.map((tool) => {
          const { id, name, description, icon: Icon, tone } = tool;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => openTool(tool)}
                className="flex h-full w-full flex-col items-start gap-3 rounded-2xl border border-line bg-surface p-4 text-left transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-soft"
              >
                <span className={`grid size-11 place-items-center rounded-xl ${tone}`}>
                  <Icon className="size-5" />
                </span>
                <span>
                  <span className="block font-semibold">{name}</span>
                  <span className="block text-sm text-muted">{description}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Drawer>
  );
}
