import {
  IconTrendingUp,
  IconTrendingDown,
  IconUsers,
  IconMessage2,
  IconBroadcast,
  IconCalendarStats,
} from "@tabler/icons-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function SectionCards({
  stats,
  consumption,
}: {
  stats?: any;
  consumption?: any;
}) {
  const cards = [
    {
      title: "Total Contacts",
      value: stats?.totalContacts?.value ?? "0",
      trend: stats?.totalContacts?.trend ?? "+0%",
      description: stats?.totalContacts?.description ?? "Total subscribers",
      icon: <IconUsers className="size-4" />,
    },
    {
      title: "Active Conversations",
      value: stats?.activeConversations?.value ?? "0",
      trend: stats?.activeConversations?.trend ?? "+0%",
      description:
        stats?.activeConversations?.description ?? "Requiring attention",
      icon: <IconMessage2 className="size-4" />,
    },
    {
      title: "Total Broadcasts",
      value: stats?.totalBroadcasts?.value ?? "0",
      trend: stats?.totalBroadcasts?.trend ?? "+0%",
      description: stats?.totalBroadcasts?.description ?? "Campaigns sent",
      icon: <IconBroadcast className="size-4" />,
    },
    {
      title: "Sent (MTD)",
      value: stats?.messagesSentMTD?.value ?? "0",
      trend: stats?.messagesSentMTD?.trend ?? "+0%",
      description: stats?.messagesSentMTD?.description ?? "Sent this month",
      icon: <IconCalendarStats className="size-4" />,
    },
  ];

  if (consumption) {
    cards.push({
      title: "WABA Consumption",
      value:
        consumption?.totalCost !== undefined
          ? `${consumption.currency === "INR" ? "₹" : "$"}${consumption.totalCost.toFixed(2)}`
          : "...",
      trend: consumption?.month ?? "This month",
      description: "Meta API usage cost",
      icon: <IconMessage2 className="size-4" />,
    });
  }

  return (
    <div
      className={`grid grid-cols-1 gap-4 px-4 lg:px-6 @xl/main:grid-cols-2 ${
        cards.length === 5 ? "@5xl/main:grid-cols-5" : "@5xl/main:grid-cols-4"
      }`}
    >
      {cards.map((card, i) => {
        const isNegative = card.trend.startsWith("-");
        const TrendIcon = isNegative ? IconTrendingDown : IconTrendingUp;
        const trendColor = isNegative ? "text-red-500" : "text-emerald-500";

        return (
          <Card
            key={i}
            className="@container/card bg-gradient-to-t from-primary/5 to-card shadow-xs dark:bg-card"
          >
            <CardHeader>
              <CardDescription>{card.title}</CardDescription>
              <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                {card.value}
              </CardTitle>
              <CardAction>
                <Badge variant="outline" className="flex items-center">
                  {card.title === "WABA Consumption" ? (
                    <span>{card.trend}</span>
                  ) : (
                    <>
                      <TrendIcon className="size-3 mr-1" />
                      {card.trend}
                    </>
                  )}
                </Badge>
              </CardAction>
            </CardHeader>
            <CardFooter className="flex-col items-start gap-1.5 text-sm">
              {card.title !== "WABA Consumption" && (
                <div
                  className={`line-clamp-1 flex gap-2 font-medium ${trendColor}`}
                >
                  <TrendIcon className="size-4" /> {card.trend} from last month
                </div>
              )}
              <div className="text-muted-foreground">{card.description}</div>
            </CardFooter>
          </Card>
        );
      })}
    </div>
  );
}
