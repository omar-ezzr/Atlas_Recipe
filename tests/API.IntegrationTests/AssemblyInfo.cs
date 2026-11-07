using Xunit;

// The existing web factories change process-wide environment variables during their lifetime.
[assembly: CollectionBehavior(DisableTestParallelization = true)]
