# Greenville Connects Mobility Dashboard

This repository contains the frontend and data pipeline code for the dashboard.

Live website: TBA \
Preview website: https://gc-mobility-dashboard.pages.dev/ \
Example: https://jsfiddle.net/Jack_Buehner/rxj6amt5/latest

## Project structure

This project is organized into two main directories:

- `frontend/`: Contains the frontend code built with Vite and React.
- `data-pipeline/`: Contains the data pipeline code responsible for processing and preparing data for the dashboard.

This project is designed to allow for the data pipeline outputs and the frontend to be hosted separately if desired. Additionally, the frontend can be injected into an existing webpage.

Example setup:

<img src="structure-diagram.svg" width="800" />

## Building the frontend

To build the frontend, navigate to the `frontend` directory and follow the instructions in the [frontend/README.md](frontend/README.md) file.

## Running the data pipeline

To run the data pipeline, navigate to the `data-pipeline` directory and follow the instructions in the [data-pipeline/README.md](data-pipeline/README.md) file.

The data pipeline processes raw data and generates the necessary outputs for the dashboard. It is a complicated process that can take a significant amount of time to run, depending on the data and the computational resources available.
Be sure to carefully read the instructions and explainations in the data pipeline README before running the pipeline.

## Releasing assets to S3

Releases are uploaded with the [AWS CLI](https://aws.amazon.com/cli/).

### Installing the AWS CLI

**Windows**

Using `winget`:

```powershell
winget install -e --id Amazon.AWSCLI
```

### Configuring credentials

The simplest option is to sign in with the same credentials you use for the AWS Console (requires AWS CLI v2.32 or newer). It will open a browser window to authorize the CLI.

```bash
aws login
```

Confirm that you are signed in as the expected account and user before uploading anything:

```bash
aws sts get-caller-identity
```

The output should show your account ID and your user or role ARN. If it returns an error, sign in again.

### Configuring for high throughput

The data folder contains a very large number of files. These settings make the CLI use the AWS Common Runtime (CRT) transfer client and increase parallelism:

```bash
aws configure set default.s3.preferred_transfer_client crt
aws configure set default.s3.max_concurrent_requests 50
aws configure set default.s3.multipart_threshold 64MB
aws configure set default.s3.multipart_chunksize 16MB
```

These are saved to `~/.aws/config` (`%UserProfile%\.aws\config` on Windows) and only need to be set once per machine.

### Uploading

The commands below use the bucket `greenville-connects`. Replace it if you use a different bucket. If you do not already have an S3 bucket for hosting the assets, create one first:

1. Upload `index.html` and `index.js` from the `frontend/dist` directory to the root of the bucket with the `Cache-Control` header set to `no-cache`:

   ```bash
   aws s3 cp frontend/dist/index.html s3://greenville-connects/index.html --cache-control no-cache
   aws s3 cp frontend/dist/index.js s3://greenville-connects/index.js --cache-control no-cache
   ```

   > [!CAUTION]
   > Failure to set the correct cache-control headers for these files may result in broken functionality for users that cannot be easily resolved without clearing their browser cache.
   > **Do not forget to set these headers.**

2. Upload the folder from `frontend/dist/<uuid>` (the folder with randomly generated letters and numbers). This folder contains all the static assets for the frontend. Keep the same folder structure when uploading to S3; `index.html` and `index.js` will look for that specific folder.

   ```bash
   aws s3 sync frontend/dist/<uuid> s3://greenville-connects/<uuid>
   ```

3. Upload the contents of the `data-pipeline/data/__public` directory to the `data` folder in the bucket. Do not include the `__public` folder itself; only upload its contents.

   ```bash
   aws s3 sync data-pipeline/data/__public s3://greenville-connects/data
   ```

Note: This folder structure can be replicated on any static file hosting service, not just S3.

### Updating without overwriting data

To update data without overwriting existing data, use the following process when uploading data:

1. Instead of uploading to `data`, upload to `data2`:

   ```bash
   aws s3 sync data-pipeline/data/__public s3://greenville-connects/data2
   ```

2. When the upload is complete, move the existing `data` folder to `old_data`. S3 has no rename operation, so this copies and then deletes each object. It may take a while.

   ```bash
   aws s3 mv s3://greenville-connects/data/ s3://greenville-connects/old_data/ --recursive
   ```

3. When the move is complete, move `data2` to `data` (this may also take between 30 and 45 minutes):

   ```bash
   aws s3 mv s3://greenville-connects/data2/ s3://greenville-connects/data/ --recursive
   ```

4. Confirm that the frontend is functional and the new data can be accessed.
5. Delete the `old_data` folder to free up space:

   ```bash
   aws s3 rm s3://greenville-connects/old_data/ --recursive
   ```

6. Delete any other files or folders that are no longer needed to free up space in the bucket.
