import { useSearchParams } from 'react-router';
import { flatSectionBundleIds } from '.';
import { useAppData, useSectionsVisibility, useToggleSectionItemVisibility } from '../../hooks';
import { notEmpty, shouldRenderStatistic, toTidyNominal } from '../../utils';
import { Section, Statistic } from '../common';
import { useComparisonModeState, useServiceAreaState } from '../options';

const travelModeDomainMap: Record<string, string> = {
  biking: 'Biking',
  carpool: 'Carpool',
  commercial: 'Commercial',
  on_demand_auto: 'Rideshare',
  private_auto: 'Personal vehicle',
  public_transit: 'Public transit',
  walking: 'Walking',
  other_travel_mode: 'Other',
};

const serviceAreaDescriptions = {
  walk: "Trips starting or ending in the route's walk service area",
  bike: "Trips starting or ending in the route's bike service area",
};

export function WorkAndSchool2() {
  const { scenarios } = useAppData();
  const { data: scenariosData } = scenarios;

  const [isComparing] = useComparisonModeState();
  const [searchParams] = useSearchParams();
  const selectedRouteIds = (searchParams.get('futures')?.split(',').filter(notEmpty) || []).slice(
    0,
    isComparing ? undefined : 1
  );
  const futures = (scenariosData?.futureRoutes || []).filter((future) =>
    selectedRouteIds.includes(future.__routeId)
  );

  // the service area on which the current commute statistics are based
  const [statsSource] = useServiceAreaState();
  const statsSourceDescription = serviceAreaDescriptions[statsSource];

  // the trip statistics from the selected stats source for each future route
  const futureAreas = futures.map(({ stats, __routeId }) => ({
    __routeId,
    methods:
      statsSource === 'bike'
        ? stats?.methods__in_service_area?.via_bike
        : stats?.methods__in_service_area?.via_walk,
    medianDuration:
      statsSource === 'bike'
        ? stats?.median_duration__in_service_area?.via_bike
        : stats?.median_duration__in_service_area?.via_walk,
  }));

  const [visibleSections] = useSectionsVisibility();
  const { editMode, handleClick } = useToggleSectionItemVisibility('Future.WorkAndSchoolCommute');
  const shouldRender = shouldRenderStatistic.bind(
    null,
    visibleSections,
    flatSectionBundleIds['Future.WorkAndSchoolCommute'],
    editMode
  );

  return (
    <Section title="Work and School" key={1}>
      <Statistic.Percent
        wrap
        label="Trips currently using public transit"
        description={statsSourceDescription}
        if={shouldRender('curr')}
        onClick={handleClick('curr')}
        data={futureAreas.map(({ __routeId, methods }) => {
          const publicTransitTrips = methods?.commute?.public_transit ?? NaN;
          const allTrips = Object.values(methods?.commute || {}).reduce(
            (sum, value) => sum + (value || 0),
            0
          );

          return { label: __routeId, value: ((publicTransitTrips / allTrips) * 100).toFixed(2) };
        })}
      />
      <Statistic.Percent
        wrap
        label="Trips that could use public transit"
        description="Excludes existing public transit trips"
        if={shouldRender('poten')}
        onClick={handleClick('poten')}
        data={futures.map(({ stats, __routeId }) => {
          const possibleConversions =
            (statsSource === 'bike'
              ? stats?.possible_conversions.via_bike
              : stats?.possible_conversions.via_walk) || 0;
          const allTrips = Object.values(stats?.methods.__all || {}).reduce(
            (sum, value) => sum + (value || 0),
            0
          );

          return { label: __routeId, value: ((possibleConversions / allTrips) * 100).toFixed(2) };
        })}
      />
      <Statistic.Number
        wrap
        label="Current median commute time (all modes)"
        unit="minutes"
        if={shouldRender('medt')}
        onClick={handleClick('medt')}
        data={futureAreas.map(({ __routeId, medianDuration }) => {
          return { label: __routeId, value: medianDuration?.commute?.toFixed(2) ?? NaN };
        })}
      />
      <Statistic.Figure
        wrap={{ f: { gridColumn: '1 / -1' } }}
        label="Current commute travel modes"
        legendBeforeTitle
        if={shouldRender('currmode')}
        onClick={handleClick('currmode')}
        plot={futureAreas
          .map(({ __routeId, methods }) => {
            return { __routeId, ...methods?.commute };
          })
          .map(({ __routeId, ...walkServiceAreaCurrentTravelMethods }) => {
            return {
              __routeId,
              plotData: toTidyNominal(travelModeDomainMap)([walkServiceAreaCurrentTravelMethods]),
            };
          })
          .map(({ __routeId, plotData }, _, array) => {
            // only include modes with values in at least one facet so that the
            // legend and y-axis omit modes that are not used
            const modesWithValues = new Set(
              array.flatMap(({ plotData }) =>
                plotData.filter((d) => d.value > 0).map((d) => d.group)
              )
            );
            const domainY = Object.values(travelModeDomainMap).filter((mode) =>
              modesWithValues.has(mode)
            );

            return {
              __routeId,
              domainY,
              plotData: plotData.filter((d) => domainY.includes(d.group)),
            };
          })
          .map(({ __routeId, domainY, plotData }, index, array) => {
            return (_, d3, { presets, utils }) => {
              const allFacetsMaxX = utils.maxAcross(
                array.flatMap(({ plotData }) => plotData),
                'fraction'
              );

              const preset = presets.horizontalBar({
                data: plotData,
                domainX: [0, allFacetsMaxX],
                domainY,
                colorDomain: Object.values(travelModeDomainMap),
                axis: {
                  label: index === array.length - 1 ? 'Percent of commutes' : '',
                  tickFormat: d3.format('.0%'),
                },
                x: 'fraction',
                y: 'group',
              });

              return {
                title: array.length > 1 ? __routeId : undefined,
                ...preset,
                color: { ...preset.color, legend: index === 0 },
                // require a sample size of at least 30 to display the figure
                sampleSizeIsTooSmall:
                  Object.values(plotData).reduce((acc, val) => acc + val.value, 0) < 30,
              };
            };
          })}
      />
    </Section>
  );
}
