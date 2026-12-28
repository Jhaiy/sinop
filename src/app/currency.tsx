import { useState } from 'react';

import { FormButtons, leaveForm } from '@/components/form';
import { Card, CurrencyList, Screen, ScreenTitle, Txt } from '@/components/parts';
import { TourTarget } from '@/components/tour';
import { formatMoney } from '@/lib/finance';
import { saveSettings, useSavedData } from '@/lib/store';
import { showToast } from '@/lib/toast';

export default function CurrencyScreen() {
  const { settings } = useSavedData();
  const [chosen, setChosen] = useState(settings.currency);

  function apply() {
    saveSettings({ currency: chosen });
    showToast({ state: 'success', title: 'Currency changed', description: chosen });
    leaveForm();
  }

  return (
    <Screen footer={<FormButtons saveLabel={`Use ${chosen}`} onSave={apply} />}>
      <ScreenTitle plain title="Currency" />
      <TourTarget id="currency.preview">
        <Card>
          <Txt className="text-xs text-muted-foreground">Amounts will look like this</Txt>
          <Txt weight="700" className="text-3xl">
            {formatMoney(123400, chosen)}
          </Txt>
          <Txt className="text-xs text-muted-foreground">Changes the symbol only. Amounts are not converted.</Txt>
        </Card>
      </TourTarget>
      <CurrencyList selected={chosen} onSelect={setChosen} />
    </Screen>
  );
}
