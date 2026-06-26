"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Coins, Star, Search } from "lucide-react"
import { useState } from "react"
import { useCurrencies, useUpdateCurrency } from "@/lib/hooks/use-currencies"
import { useTranslation } from "react-i18next"

export function CurrencyManagement() {
  const { t } = useTranslation()
  const [search, setSearch] = useState("")
  const { data: currencies = [], isLoading } = useCurrencies(false)
  const updateCurrency = useUpdateCurrency()

  const filtered = currencies.filter((c) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
  })

  const enabledCount = currencies.filter((c) => c.isEnabled).length

  const handleToggle = (id: string, isEnabled: boolean) => {
    updateCurrency.mutate({ id, updates: { isEnabled } })
  }

  const handleSetDefault = (id: string) => {
    updateCurrency.mutate({ id, updates: { isDefault: true } })
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Coins className="h-5 w-5" />
          <CardTitle>{t("settings.currencies.title", "Currencies")}</CardTitle>
        </div>
        <CardDescription>
          {t(
            "settings.currencies.description",
            "Choose which currencies your company uses and set a default. Enabled currencies appear when creating or editing employees.",
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("settings.currencies.searchPlaceholder", "Search currency or code...")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Badge variant="secondary">
            {t("settings.currencies.enabledCount", "{{count}} enabled", { count: enabledCount })}
          </Badge>
        </div>

        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("settings.currencies.currency", "Currency")}</TableHead>
                <TableHead className="w-[100px]">{t("settings.currencies.code", "Code")}</TableHead>
                <TableHead className="w-[90px]">{t("settings.currencies.symbol", "Symbol")}</TableHead>
                <TableHead className="w-[140px] text-center">{t("settings.currencies.default", "Default")}</TableHead>
                <TableHead className="w-[120px] text-center">{t("settings.currencies.enabled", "Enabled")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    {t("common.loading", "Loading...")}
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    {t("settings.currencies.empty", "No currencies found.")}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((currency) => (
                  <TableRow key={currency.id}>
                    <TableCell className="font-medium">{currency.name}</TableCell>
                    <TableCell>
                      <span className="font-mono text-sm">{currency.code}</span>
                    </TableCell>
                    <TableCell>
                      <span className="text-lg">{currency.symbol}</span>
                    </TableCell>
                    <TableCell className="text-center">
                      {currency.isDefault ? (
                        <Badge className="gap-1">
                          <Star className="h-3 w-3 fill-current" />
                          {t("settings.currencies.default", "Default")}
                        </Badge>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={updateCurrency.isPending}
                          onClick={() => handleSetDefault(currency.id)}
                        >
                          {t("settings.currencies.setDefault", "Set default")}
                        </Button>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <Switch
                        checked={currency.isEnabled}
                        disabled={updateCurrency.isPending || currency.isDefault}
                        onCheckedChange={(checked) => handleToggle(currency.id, checked)}
                      />
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
